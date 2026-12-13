const { TestEnvironment } = require("jest-environment-jsdom");
const capture = require("./capture.cjs");

module.exports = class CoverageEnvironment extends TestEnvironment {
  async teardown() {
    try { capture(this.global); }
    finally { await super.teardown(); }
  }
};
