import assert from "node:assert/strict";
import { test } from "node:test";
import { setPictureHost, picUrl, fromLink } from "../pictures.js";

test("picture names follow today's address; other addresses are left alone", () => {
  globalThis.document ||= new EventTarget();
  setPictureHost("https://a-b.trycloudflare.com");
  assert.equal(picUrl("pic:sloop 1.webp"), "https://a-b.trycloudflare.com/sloop%201.webp");
  assert.equal(picUrl("token/orc.png"), "token/orc.png");
  assert.equal(picUrl(undefined), undefined);
  setPictureHost("https://evil.example");
  assert.equal(picUrl("pic:a.png"), "");
  assert.deepEqual(fromLink("#pictures=http%3A%2F%2F127.0.0.1%3A8010&key=k"), { address: "http://127.0.0.1:8010", key: "k" });
  assert.equal(fromLink("#pictures=https%3A%2F%2Fevil.example&key=k"), null);
});
