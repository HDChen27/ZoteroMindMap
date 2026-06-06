import { describe, expect, it } from "vitest";

import { renderSettingsRootHTML } from "../../src/modules/ui/settings-page";

describe("renderSettingsRootHTML", () => {
  it("wraps the preference UI in the XHTML namespace", () => {
    const html = renderSettingsRootHTML({
      apiKey: "",
      apiUrl: "https://api.deepseek.com",
      model: "",
      hybridEnabled: false,
      fallbackToRule: true,
      temperature: "0.7",
      maxOutputTokens: "2048",
      maxInputChars: "12000",
      maxPointsPerCategory: "4",
      maxEvidencePerCategory: "5",
    });

    expect(html).toContain(
      'xmlns:html="http://www.w3.org/1999/xhtml" class="zmm-settings-root"',
    );
    expect(html).toContain("<html:style>");
    expect(html).not.toContain("<html:h2");
    expect(html).toContain('class="zmm-settings-tabs"');
    expect(html).toContain('class="zmm-settings-tabs-inner"');
    expect(html).toContain('id="zmm-summary-api-url-mount"');
  });
});
