import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { htmlToPlainText, sanitizeGeneratedLines, sanitizeGeneratedText } from "./plain-text";

describe("htmlToPlainText", () => {
  it("turns job-board HTML into readable sentences without tags", () => {
    const html = `<p>Wir stehen ganz am Anfang.</p>
<h2>Aufgaben</h2>
<p>Als Founders Associate arbeitest du direkt mit den Gründern.</p>
<li>Unterstützung bei Deal-Screening</li>
<p> <strong>Ein Plus, aber kein Muss:</strong> </p>`;
    const plain = htmlToPlainText(html);
    assert.equal(plain.includes("<"), false);
    assert.equal(plain.includes(">"), false);
    assert.match(plain, /Wir stehen ganz am Anfang/);
    assert.match(plain, /Aufgaben/);
    assert.match(plain, /Deal-Screening/);
    assert.match(plain, /Ein Plus, aber kein Muss/);
  });

  it("decodes escaped tags then strips them", () => {
    const plain = htmlToPlainText("&lt;p&gt;Remote React role&lt;/p&gt;&amp;nbsp;now");
    assert.equal(plain.includes("<p>"), false);
    assert.match(plain, /Remote React role/);
    assert.match(plain, /now/);
  });

  it("leaves ordinary sentences unchanged", () => {
    assert.equal(htmlToPlainText("Location aligns with your Germany target corridor."), "Location aligns with your Germany target corridor.");
  });

  it("turns Camunda-style paragraph tags into a sentence", () => {
    const plain = htmlToPlainText(
      `<p style="min-height:1.5em"> Camunda is <strong>the enterprise platform for agentic orchestration</strong>, enabling organizations to coordi`
    );
    assert.equal(plain.includes("<"), false);
    assert.equal(plain.includes("style="), false);
    assert.equal(plain, "Camunda is the enterprise platform for agentic orchestration, enabling organizations to coordi");
  });

  it("drops escaped iCIMS wrapper markup", () => {
    const plain = htmlToPlainText(
      `&lt;div class=&quot;iCIMS_InfoMsg iCIMS_InfoMsg_Job&quot;&gt; &lt;div class=&quot;iCIMS_Expandable_Container&quot;&gt; &lt;div The Orchard seeks a Business and Legal Affairs Manager.`
    );
    assert.equal(plain.includes("<"), false);
    assert.equal(plain.includes("&lt;"), false);
    assert.equal(plain.includes("iCIMS_InfoMsg"), false);
    assert.match(plain, /The Orchard seeks a Business and Legal Affairs Manager/);
  });
});

describe("sanitizeGeneratedLines", () => {
  it("drops empty and tagged-only noise after stripping", () => {
    assert.deepEqual(sanitizeGeneratedLines(["  <p>Must ship weekly.</p>  ", "<p> </p>", 12]), [
      "Must ship weekly.",
      "12",
    ]);
    assert.equal(sanitizeGeneratedText("<h2>Must-haves</h2>"), "Must-haves");
  });
});
