export function renderMinerUSettingsPanel() {
  return `
    <html:div class="zmm-pref-card">
      <html:label class="zmm-settings-checkbox">
        <html:input id="zmm-mineru-enabled" type="checkbox"></html:input>
        启用 MinerU 解析
      </html:label>

      <html:label class="zmm-pref-label" for="zmm-mineru-api-key">API 密钥</html:label>
      <html:input
        class="zmm-pref-input"
        type="password"
        id="zmm-mineru-api-key"
        placeholder="sk-..."
      ></html:input>
      <html:p class="zmm-pref-sub">使用自己的密钥，直连 mineru.net。</html:p>

      <html:div class="zmm-pref-actions">
        <html:button class="zmm-pref-btn" type="button" id="zmm-mineru-test-connection">测试连接</html:button>
        <html:span id="zmm-mineru-test-status" class="zmm-pref-conn-status"></html:span>
      </html:div>
    </html:div>

    <html:details class="zmm-pref-card zmm-pref-collapse">
      <html:summary>高级解析过滤器</html:summary>
      <html:p>可在这里配置后续的章节过滤、图表过滤和批处理策略（待实现）。</html:p>
    </html:details>

    <html:div class="zmm-pref-card">
      <html:div class="zmm-pref-label">管理文件</html:div>
      <html:div class="zmm-pref-progress-line">
        <html:div class="zmm-pref-progress-track">
          <html:div class="zmm-pref-progress-fill" id="zmm-mineru-mgr-progress-fill"></html:div>
        </html:div>
        <html:div class="zmm-pref-progress-num" id="zmm-mineru-mgr-progress-label">0 / 0</html:div>
      </html:div>
      <html:p class="zmm-pref-sub" id="zmm-mineru-mgr-status">准备就绪</html:p>
      <html:div class="zmm-pref-actions">
        <html:button class="zmm-pref-btn" type="button" id="zmm-mineru-mgr-start">立即同步缓存</html:button>
        <html:button class="zmm-pref-btn secondary" type="button" id="zmm-mineru-mgr-repair">修复缓存</html:button>
        <html:button class="zmm-pref-btn danger" type="button" id="zmm-mineru-mgr-clear">删除所有缓存</html:button>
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
            <html:input class="zmm-mgr-tag-search" type="text" id="zmm-mineru-mgr-tag-query" placeholder="筛选标签"></html:input>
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
      <html:div class="zmm-pref-actions">
        <html:button class="zmm-pref-btn secondary" type="button" id="zmm-mineru-mgr-copy-log">复制调试日志</html:button>
        <html:button class="zmm-pref-btn secondary" type="button" id="zmm-mineru-mgr-clear-log">清空日志</html:button>
      </html:div>
      <html:textarea
        id="zmm-mineru-mgr-debug-log"
        class="zmm-debug-log"
        readonly="readonly"
        placeholder="解析时会在这里输出 MinerU 调试日志。"
      ></html:textarea>
    </html:div>
  `;
}
