export function renderMinerUSettingsPanel() {
  return `
    <html:div class="zmm-pref-card">
      <html:div class="zmm-pref-section">
        <html:div id="zmm-mineru-enabled-mount"></html:div>

        <html:label class="zmm-pref-label" for="zmm-mineru-api-key">API 密钥</html:label>
        <html:div id="zmm-mineru-api-key-mount"></html:div>
        <html:p class="zmm-pref-sub">使用自己的密钥，直连 mineru.net。</html:p>

        <html:div class="zmm-pref-actions">
          <html:span id="zmm-mineru-test-button-mount"></html:span>
          <html:span id="zmm-mineru-test-status-mount"></html:span>
        </html:div>
      </html:div>

      <html:details class="zmm-pref-collapse zmm-pref-section">
        <html:summary>高级解析过滤器</html:summary>
        <html:p>可在这里配置后续的章节过滤、图表过滤和批处理策略（待实现）。</html:p>
      </html:details>

      <html:div class="zmm-pref-section">
        <html:div class="zmm-pref-label">管理文件</html:div>
        <html:div class="zmm-pref-progress-line">
          <html:div class="zmm-pref-progress-track">
            <html:div class="zmm-pref-progress-fill" id="zmm-mineru-mgr-progress-fill"></html:div>
          </html:div>
          <html:div class="zmm-pref-progress-num" id="zmm-mineru-mgr-progress-label">0 / 0</html:div>
        </html:div>
        <html:p class="zmm-pref-sub" id="zmm-mineru-mgr-status">准备就绪</html:p>
        <html:div class="zmm-pref-actions">
          <html:span id="zmm-mineru-mgr-start-mount"></html:span>
          <html:span id="zmm-mineru-mgr-repair-mount"></html:span>
          <html:span id="zmm-mineru-mgr-clear-mount"></html:span>
        </html:div>
        <html:div class="zmm-mgr-shell" style="margin-top:10px;">
          <html:div class="zmm-mgr-sidebar">
            <html:div class="zmm-mgr-side-card">
              <html:div class="zmm-mgr-side-title">文献库</html:div>
              <html:div id="zmm-mineru-mgr-collections"></html:div>
            </html:div>
            <html:div class="zmm-mgr-side-card" style="flex:1;">
              <html:div class="zmm-mgr-side-title">标签</html:div>
              <html:div id="zmm-mineru-mgr-tag-stats"></html:div>
              <html:div class="zmm-mgr-tags" id="zmm-mineru-mgr-tags"></html:div>
              <html:div id="zmm-mineru-mgr-tag-query-mount"></html:div>
            </html:div>
          </html:div>
          <html:div class="zmm-mgr-main">
            <html:div class="zmm-mgr-headers">
              <html:span>●</html:span>
              <html:span>Title</html:span>
              <html:span>Author</html:span>
              <html:span style="text-align:right;">Year</html:span>
            </html:div>
            <html:div class="zmm-mgr-list" id="zmm-mineru-mgr-list"></html:div>
          </html:div>
        </html:div>
        <html:div class="zmm-pref-actions" style="margin-top:12px;">
          <html:span id="zmm-mineru-mgr-copy-log-mount"></html:span>
          <html:span id="zmm-mineru-mgr-clear-log-mount"></html:span>
        </html:div>
        <html:div id="zmm-mineru-mgr-debug-log-mount"></html:div>
      </html:div>
    </html:div>
  `;
}
