import { describe, expect, it, vi } from 'vitest';
import { createElement, isValidElement, type ReactNode, type ReactElement, type MouseEvent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WaiverServiceExample } from '@/components/waiver-service-example';
import { TOOLS } from '@/lib/analysis-toolkit/tools';
import { readFileSync } from 'node:fs';
type LinkProps = { children?: ReactNode; href?: string; onClick?: (e: MouseEvent<HTMLAnchorElement>) => void };
function links(node: ReactNode): ReactElement<LinkProps>[] {
  if (Array.isArray(node)) return node.flatMap(links);
  if (!isValidElement<LinkProps>(node)) return [];
  return [...(node.props.href ? [node] : []), ...links(node.props.children)];
}
describe('fictional waiver service-access walkthrough', () => {
  it('is opt-in and connects the five steps to existing working tools without invented results', () => {
    const html = renderToStaticMarkup(createElement(WaiverServiceExample, { onChoose: () => {} }));
    expect(html).toContain('<details');
    expect(html).not.toContain('<details open');
    expect((html.match(/<h3>/g) ?? []).length).toBe(5);
    for (const id of ['needs','equityia','equitydash','cea','cfir','reaim','evalfw']) {
      expect(TOOLS.some(t => t.id === id)).toBe(true);
      expect(html).toContain(`href="/practice/analysis-toolkit?tool=${id}"`);
    }
    expect(html).toContain('fictional learning scenario');
    expect(html).toContain('No counts, costs, targets or outcomes are supplied');
    expect(html).toContain('____');
    expect(html).toContain('Keep the work private');
    expect(html).toContain('do not determine a person');
    expect(html).toContain('The roles below are suggestions');
    expect(html).toContain('Agree with your team on who can take each step');
    expect(html).toContain('A service-process lead and data analyst');
  });
  it('opens tools in the current workspace on a normal click and preserves modified-click navigation', () => {
    const onChoose=vi.fn(); const a=links(WaiverServiceExample({onChoose}))[0];
    const preventDefault=vi.fn();
    const event={button:0,metaKey:false,ctrlKey:false,shiftKey:false,altKey:false,preventDefault} as unknown as MouseEvent<HTMLAnchorElement>;
    a.props.onClick!(event);
    expect(preventDefault).toHaveBeenCalledOnce();expect(onChoose).toHaveBeenCalledWith('needs');
    onChoose.mockClear();preventDefault.mockClear();
    a.props.onClick!({...event,ctrlKey:true});
    expect(preventDefault).not.toHaveBeenCalled();expect(onChoose).not.toHaveBeenCalled();
  });
  it('uses the existing focused tool opener and does not replace workspace state', () => {
    const source=readFileSync('components/analysis-toolkit.tsx','utf8');
    expect(source).toContain('<WaiverServiceExample onChoose={open} />');
    const example=readFileSync('components/waiver-service-example.tsx','utf8');
    expect(example).not.toMatch(/setWs|setRows|setField|localStorage|fetch\(/);
  });
});
