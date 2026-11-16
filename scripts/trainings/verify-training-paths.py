"""Audit every authored route without inferring editorial or media approval."""
from pathlib import Path
import hashlib
import json

reports = []
for name in ['cultural-humility', 'psychological-safety']:
    source = Path('data/trainings/built') / (name + '.json')
    raw = source.read_bytes()
    training = json.loads(raw)
    versions = []
    assert len(training['simulations']) == 11
    for sim in training['simulations']:
        decisions = {d['id']: d for d in sim['decisions']}
        assert len(decisions) == len(sim['decisions'])
        seen, routes = set(), []
        def walk(current, path, main_count):
            if current == 'end':
                assert main_count == 3, (name, sim['version'], path, main_count)
                routes.append(path)
                return
            assert current in decisions, (name, sim['version'], current)
            assert current not in [step[0] for step in path], 'Cycle in simulation'
            decision = decisions[current]
            assert 2 <= len(decision['choices']) <= 4
            if not decision['recovery']:
                assert len(decision['choices']) == 4
            for choice in decision['choices']:
                assert choice['consequence'].strip() and 2 <= len(choice['feedback']) <= 4
                seen.add((current, choice['id']))
                walk(choice['next'], path + [(current, choice['id'])], main_count + (not decision['recovery']))
        walk(sim['start'], [], 0)
        expected = {(d['id'], c['id']) for d in sim['decisions'] for c in d['choices']}
        assert seen == expected, (name, sim['version'], 'Unreachable choices')
        versions.append({'version': sim['version'], 'completeRoutes': len(routes), 'reachableChoices': len(seen),
                         'everyRouteReachesEnd': True, 'mainDecisionsPerRoute': 3,
                         'maximumDecisions': max(map(len, routes))})
    reports.append({'training': name, 'sourceSha256': hashlib.sha256(raw).hexdigest(), 'versions': versions})
result = {'date': '2026-11-16', 'status': 'passed', 'scope': 'All authored graph routes; not browser interaction or editorial/media approval.',
          'reports': reports}
Path('data/editorial/reviews/2026-11-16-training-route-verification.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf8')
print(json.dumps({'versions': sum(len(r['versions']) for r in reports),
                  'completeRoutes': sum(v['completeRoutes'] for r in reports for v in r['versions']), 'status': 'passed'}))
