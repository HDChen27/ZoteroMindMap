import { describe, expect, it } from "vitest";

import { renderMinerUSettingsPanel } from "../../src/modules/ui/mineru-settings-render";

describe("renderMinerUSettingsPanel", () => {
  it("renders mount points for controls that Zotero must create as HTML DOM nodes", () => {
    const html = renderMinerUSettingsPanel();

    expect((html.match(/class="zmm-pref-card"/g) ?? []).length).toBe(1);
    expect(html).toContain('id="zmm-mineru-enabled-mount"');
    expect(html).toContain('id="zmm-mineru-api-key-mount"');
    expect(html).toContain('id="zmm-mineru-test-button-mount"');
    expect(html).toContain('id="zmm-mineru-test-status-mount"');
    expect(html).toContain('id="zmm-mineru-mgr-start-mount"');
    expect(html).toContain('id="zmm-mineru-mgr-repair-mount"');
    expect(html).toContain('id="zmm-mineru-mgr-clear-mount"');
    expect(html).toContain('id="zmm-mineru-mgr-tag-query-mount"');
    expect(html).toContain('id="zmm-mineru-mgr-debug-log-mount"');
    expect(html).not.toContain("<html:input");
    expect(html).not.toContain("<html:button");
    expect(html).not.toContain("<html:textarea");
  });
});
