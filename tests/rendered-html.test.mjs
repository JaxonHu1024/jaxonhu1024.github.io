import assert from "node:assert/strict";
import test from "node:test";
import { profile } from "../app/profile.ts";

async function render(pathname) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request(new URL(pathname, "http://localhost/"), {
    headers: { accept: "text/html" },
  }), {
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  }, { waitUntil() {}, passThroughOnException() {} });
}

test("the initial HTML contains the public profile and share metadata", async () => {
  const response = await render("/");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^text\/html/);
  const html = await response.text();
  assert.match(html, /<html lang="en"/);
  assert.match(html, /<title>Jaxon Hu — AI Engineer<\/title>/);
  assert.match(html, /<meta name="theme-color" content="#04080B"/);
  assert.match(html, /rel="canonical" href="https:\/\/jaxonhu1024\.github\.io\/"/);
  assert.match(html, /property="og:title" content="Jaxon Hu — AI Engineer"/);
  assert.match(html, /property="og:image" content="https:\/\/jaxonhu1024\.github\.io\/assets\/studio-share\.jpg"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  const person = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.deepEqual(person, profile);
  assert.equal(person.name, "Jaxon Hu");
  assert.equal(person.jobTitle, "AI Engineer");
  assert.equal(person.sameAs.length, 3);
  for (const link of person.sameAs) assert.ok(html.includes(`href="${link}"`));
  assert.match(html, /href="https:\/\/x\.com\/\w+"/);
  assert.match(html, /href="mailto:jaxonhu01@gmail\.com"/);
  assert.doesNotMatch(html, /flight|traveler|travel-map|atlas|airport|\.csv|\/private\//i);
});

test("both languages, career, education and full publication titles ship without client rendering", async () => {
  const html = (await (await render("/")).text()).split("</main>")[0];
  assert.deepEqual([...html.matchAll(/<section id="([^"]+)"/g)].map(match => match[1]),
    ["home", "work", "about", "contact"]);
  for (const phrase of [
    "AI 工程师", "I build AI agents and", "multimodal systems.", "我专注于 AI 智能体与",
    "ByteDance", "Senior AI Engineer", "Alibaba", "Machine Learning Engineer",
    "International Digital Commerce Group", "DAMO Academy", "字节跳动", "阿里巴巴",
    "Nanyang Technological University", "南洋理工大学", "东南大学", "Southeast University",
  ]) assert.ok(html.includes(phrase), phrase);
  const publications = html.match(/<details id="publications">([\s\S]+?)<\/details>/)[1];
  assert.match(publications, /ResFi: WiFi-Enabled Device-Free Respiration Detection Based on Deep Learning/);
  assert.match(publications, /Road-Network-Based Fast Geolocalization/);
  assert.equal((publications.match(/ieeexplore\.ieee\.org\/document\//g) ?? []).length, 2);
  assert.doesNotMatch(html.split('id="about"')[0], /IEEE|Publications|Research/);
});

test("the poster is responsive, and work and contact visuals are lazy and reserve space", async () => {
  const html = await (await render("/")).text();
  assert.match(html, /<source media="\(max-aspect-ratio: 4\/5\)" srcSet="\/assets\/studio-mobile.webp"/i);
  const images = [...html.matchAll(/<img [^>]*>/g)].map(match => match[0]);
  assert.equal(images.length, 5);
  for (const image of images) {
    assert.match(image, / width="[1-9]\d*"/);
    assert.match(image, / height="[1-9]\d*"/);
  }
  assert.match(images[1], /fetchpriority="high"/i);
  for (const image of images.slice(2)) assert.match(image, /loading="lazy"/);
});

for (const [pathname, status] of [["/404", 200], ["/no-such-page", 404]]) {
  test(`${pathname} keeps a usable recovery link`, async () => {
    const response = await render(pathname);
    assert.equal(response.status, status);
    const html = await response.text();
    assert.match(html, /Page not found/);
    assert.match(html, /返回首页/);
    assert.match(html, /href="\/#home"/);
    assert.doesNotMatch(html, /id="portrait"/);
  });
}
