import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,it,expect} from "vitest";
import {ResourceReading} from "../components/resource-reading";
describe("authored reading headings and links",()=>{
 it("gives a structured job aid semantic headings and a verified named link",()=>{
  const html=renderToStaticMarkup(createElement(ResourceReading,{paragraphs:["## Before the conversation","Ask a clear question.","Use the [Stay and Exit course](/r/stay-and-exit-interviews)."],internalLinks:{"/r/stay-and-exit-interviews":"/r/stay-and-exit-interviews"}}));
  expect(html).toContain("<h2>Before the conversation</h2>");
  expect(html).toContain('<a href="/r/stay-and-exit-interviews">Stay and Exit course</a>.');
  expect(html).not.toContain("## Before");
 });
 it("does not turn an unverified internal destination or unsafe scheme into a link",()=>{
  const html=renderToStaticMarkup(createElement(ResourceReading,{paragraphs:["[Unverified](/missing-resource)","[Unsafe](javascript:alert(1))","# <script>unsafe</script>"]}));
  expect(html).not.toContain('<a ');
  expect(html).toContain('<h2>&lt;script&gt;unsafe&lt;/script&gt;</h2>');
 });
});
