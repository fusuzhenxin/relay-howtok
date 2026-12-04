(function () {
  var CHECKS = [
    ["connectivity", "连通性"],
    ["model_echo", "模型名回显"],
    ["usage", "计费元数据"],
    ["schema", "响应结构"],
    ["identity", "模型自述身份"],
    ["math", "精确计算(动态题)"],
    ["context", "上下文完整性"],
    ["token_sanity", "Token 计数合理性"],
    ["cutoff", "知识 cutoff 自述"],
    ["instruction", "指令遵循精度"],
    ["cache", "缓存命中行为"]
  ];
  var VERDICT = {
    pass: { label: "未见异常", cls: "border-accent/40 bg-accent-soft text-accent-strong", dot: "bg-accent", mark: "✓", line: "通过检测" },
    suspect: { label: "存疑", cls: "border-amber-400/40 bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-400", dot: "bg-amber-500", mark: "!", line: "存在存疑" },
    fail: { label: "未通过", cls: "border-red-400/40 bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-400", dot: "bg-red-500", mark: "✕", line: "未通过" },
    unknown: { label: "信息不足", cls: "border-border bg-surface-secondary text-muted", dot: "bg-muted", mark: "–", line: "结果不明确" }
  };
  var TONE = {
    pass: "text-accent-strong",
    suspect: "text-amber-600 dark:text-amber-400",
    fail: "text-red-600 dark:text-red-400",
    unknown: "text-muted/60"
  };
  var ON = "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors border-accent bg-accent text-white";
  var OFF = "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors border-border bg-background text-foreground hover:border-accent/50 hover:text-accent-strong";

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function selectedModel(form) {
    var manual = form.querySelector("[data-model-manual]");
    if (manual && !manual.hidden && manual.value.trim()) return manual.value.trim();
    var select = form.querySelector("[data-model-select]");
    return select ? select.value.trim() : "";
  }

  function clearReplicaNote(form) {
    form.querySelectorAll("[data-local-note]").forEach(function (node) { node.remove(); });
  }

  function domainOf(value) {
    try {
      var withScheme = /^[a-z]+:\/\//i.test(value) ? value : "https://" + value;
      return new URL(withScheme).hostname || value;
    } catch (e) {
      return value;
    }
  }

  function stamp() {
    var now = new Date();
    function pad(n) { return String(n).padStart(2, "0"); }
    return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()) + " " + pad(now.getHours()) + ":" + pad(now.getMinutes());
  }

  function reportText(meta, report) {
    var verdict = VERDICT[report.verdict] || VERDICT.unknown;
    var lines = [
      "模型检测报告 - HowToken",
      "被检方：" + meta.domain,
      "检测方：www.howtoken.tech",
      "检测模型：" + meta.model,
      "检测时间：" + meta.time,
      "检测结论：" + verdict.line,
      "",
      "检测项："
    ];
    (report.checks || []).forEach(function (item) {
      var tone = VERDICT[item.status] || VERDICT.unknown;
      lines.push("- " + item.label + "：" + tone.label + "（" + item.detail + "）");
    });
    lines.push("");
    lines.push("单次检测存在噪声，「存疑」「未通过」不等于该站点一定有问题，建议换时段多测几次看趋势。");
    lines.push("https://www.howtoken.tech/verify/");
    return lines.join("\n");
  }

  function showError(out, message) {
    out.textContent = "";
    out.appendChild(el("div", "mt-5 rounded-xl border border-red-400/40 bg-red-50 p-4 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-400", message || "检测没有完成"));
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function showProgress(out, step) {
    out.textContent = "";
    var section = el("section", "mt-6");
    var track = el("div", "h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary");
    var width = Math.round((Math.max(step, 0) + 1) / CHECKS.length * 92);
    var bar = el("div", "h-full rounded-full bg-accent transition-all duration-500 ease-out");
    bar.style.width = width + "%";
    track.appendChild(bar);
    section.appendChild(track);
    var list = el("div", "mt-4 overflow-hidden rounded-2xl border border-border bg-surface");
    CHECKS.forEach(function (item, index) {
      var row = el("div", "flex items-center gap-3 p-4" + (index ? " border-t border-border" : ""));
      if (index <= step) {
        row.appendChild(el("span", "h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent"));
      } else {
        row.appendChild(el("span", "shrink-0 text-sm text-muted/50", "○"));
      }
      row.appendChild(el("p", "text-sm font-medium text-foreground", item[1]));
      row.appendChild(el("span", "ml-auto text-xs text-muted", index <= step ? "检测中…" : "待检测"));
      list.appendChild(row);
    });
    section.appendChild(list);
    out.appendChild(section);
  }

  function showReport(out, meta, report) {
    var verdict = VERDICT[report.verdict] || VERDICT.unknown;
    out.textContent = "";
    var banner = el("div", "rounded-2xl border p-5 " + verdict.cls);
    var head = el("div", "flex flex-wrap items-center gap-2");
    head.appendChild(el("span", "h-2.5 w-2.5 rounded-full " + verdict.dot));
    head.appendChild(el("span", "font-display text-lg font-bold", "检测结论：" + verdict.label));
    var seconds = (Number(report.elapsedMs) || 0) / 1000;
    head.appendChild(el("span", "ml-auto text-xs opacity-70", "耗时 " + seconds.toFixed(1) + "s"));
    banner.appendChild(head);
    banner.appendChild(el("p", "mt-2 text-sm leading-relaxed", report.summary || ""));
    var section = el("section", "mt-6");
    section.appendChild(banner);

    var card = el("div", "mt-4 rounded-2xl border border-border bg-surface p-6 shadow-card");
    card.appendChild(el("h3", "font-display text-base font-bold text-foreground", "模型检测报告"));
    var grid = el("div", "mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2");
    [
      ["被检方", meta.domain],
      ["检测方", "www.howtoken.tech"],
      ["检测模型", meta.model],
      ["检测时间", meta.time]
    ].forEach(function (pair) {
      var line = el("p");
      line.appendChild(el("span", "text-muted", pair[0]));
      line.appendChild(el("span", "ml-2 break-all font-medium text-foreground", pair[1]));
      grid.appendChild(line);
    });
    card.appendChild(grid);

    var sealWrap = el("div", "mt-5 flex justify-center");
    var seal = el("div", "flex h-24 w-24 -rotate-6 flex-col items-center justify-center rounded-full border-[3px] text-center " + verdict.cls);
    seal.appendChild(el("span", "text-2xl font-bold leading-none", verdict.mark));
    seal.appendChild(el("span", "mt-1.5 text-[11px] font-bold leading-tight", verdict.line));
    sealWrap.appendChild(seal);
    card.appendChild(sealWrap);

    var tableWrap = el("div", "mt-5 overflow-x-auto rounded-xl border border-border");
    var table = el("table", "w-full min-w-[440px] text-left text-sm");
    var thead = el("thead", "bg-surface-secondary text-xs text-muted");
    var headRow = el("tr");
    ["检测项", "结果", "说明"].forEach(function (name) {
      headRow.appendChild(el("th", "p-2.5 font-medium", name));
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    var tbody = el("tbody");
    (report.checks || []).forEach(function (item) {
      var tone = VERDICT[item.status] || VERDICT.unknown;
      var row = el("tr", "border-t border-border align-top");
      row.appendChild(el("td", "p-2.5 font-medium text-foreground", item.label));
      row.appendChild(el("td", "p-2.5 font-bold " + (TONE[item.status] || TONE.unknown), tone.mark + " " + tone.label));
      row.appendChild(el("td", "p-2.5 text-xs leading-relaxed text-muted", item.detail || ""));
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    tableWrap.appendChild(table);
    card.appendChild(tableWrap);

    var actions = el("div", "mt-5 flex flex-wrap items-center gap-3");
    var text = reportText(meta, report);
    var share = el("button", "rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-accent-strong", "分享");
    share.type = "button";
    var copy = el("button", "rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-accent/40", "复制报告");
    copy.type = "button";
    var note = el("span", "text-xs text-muted", "");
    function flash(message) {
      note.textContent = message;
      setTimeout(function () { if (note.textContent === message) note.textContent = ""; }, 2200);
    }
    function copyText() {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { flash("已复制到剪贴板"); }, function () { flash("复制失败，请手动选择文本复制"); });
      } else {
        flash("复制失败，请手动选择文本复制");
      }
    }
    share.addEventListener("click", function () {
      if (navigator.share) {
        navigator.share({ title: meta.domain + " 的模型检测报告", text: meta.model + " 检测结论：" + verdict.line, url: location.href }).catch(function () {});
        return;
      }
      copyText();
    });
    copy.addEventListener("click", copyText);
    actions.appendChild(share);
    actions.appendChild(copy);
    actions.appendChild(note);
    card.appendChild(actions);
    card.appendChild(el("p", "mt-4 text-xs leading-relaxed text-muted", "Key 只用于这一次发往你填写的接口，不写入日志，也不保存。"));
    section.appendChild(card);
    out.appendChild(section);
    out.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function boot() {
    var form = document.querySelector("form[data-verify]");
    if (!form) return;
    var out = document.getElementById("verify-out");
    if (!out) {
      out = document.createElement("div");
      out.id = "verify-out";
      form.insertAdjacentElement("afterend", out);
    }
    var urlInput = form.querySelector('input[type="url"]');
    var keyInput = form.querySelector('input[type="password"]');
    var submit = form.querySelector('button[type="submit"]');
    clearReplicaNote(form);
    try {
      var preset = new URLSearchParams(location.search).get("url");
      if (preset && urlInput && !urlInput.value) urlInput.value = preset;
    } catch (e) {}
    var chips = form.querySelector(".space-y-2\\.5") || form.querySelector(".space-y-2\\.5, .space-y-2");
    if (!chips) {
      var labels = form.querySelectorAll("label");
      for (var i = 0; i < labels.length; i++) {
        if (labels[i].textContent.indexOf("检测模型") >= 0) {
          chips = labels[i].nextElementSibling;
          break;
        }
      }
    }
    if (chips) chips.hidden = true;
    var hint = chips ? chips.nextElementSibling : null;
    if (hint) hint.hidden = true;
    var holder = chips ? chips.parentNode : form;
    var filter = el("input", "mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted/60 focus:border-accent");
    filter.type = "search";
    filter.placeholder = "搜索模型";
    filter.setAttribute("aria-label", "搜索模型");
    var select = el("select", "mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-accent");
    select.setAttribute("data-model-select", "1");
    var manual = el("input", "mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted/60 focus:border-accent");
    manual.type = "text";
    manual.placeholder = "手动填写模型名，例如 deepseek-chat";
    manual.setAttribute("data-model-manual", "1");
    manual.hidden = true;
    manual.autocomplete = "off";
    var status = el("p", "mt-1 block text-[11px] leading-4 text-muted", "填写地址和 Key 后自动读取该站模型，也可以手动填写");
    status.setAttribute("data-model-status", "1");
    function setStatus(text, bad) {
      status.textContent = text;
      status.className = bad
        ? "mt-1 block text-[11px] leading-4 text-red-600"
        : "mt-1 block text-[11px] leading-4 text-muted";
    }
    var manualBtn = el("button", "mt-2 text-[11px] font-medium text-accent-strong hover:underline", "手动填写");
    manualBtn.type = "button";
    if (chips) {
      holder.insertBefore(filter, chips);
      holder.insertBefore(select, chips);
      holder.insertBefore(manual, chips);
      holder.insertBefore(manualBtn, chips);
      holder.insertBefore(status, chips);
    } else {
      holder.appendChild(filter);
      holder.appendChild(select);
      holder.appendChild(manual);
      holder.appendChild(manualBtn);
      holder.appendChild(status);
    }
    var models = [];
    var fetchedFor = "";
    var loadTimer = null;
    var loadSeq = 0;

    function groupName(id) {
      var low = id.toLowerCase();
      var groups = [
        ["claude", "Claude"], ["gpt", "OpenAI"], ["chatgpt", "OpenAI"], ["o1", "OpenAI"], ["o3", "OpenAI"],
        ["gemini", "Gemini"], ["grok", "Grok"], ["deepseek", "DeepSeek"], ["qwen", "通义"],
        ["glm", "智谱"], ["doubao", "豆包"], ["kimi", "Kimi"], ["moonshot", "Kimi"],
        ["hunyuan", "混元"], ["mistral", "Mistral"], ["llama", "Llama"]
      ];
      for (var n = 0; n < groups.length; n++) {
        if (low.indexOf(groups[n][0]) >= 0) return groups[n][1];
      }
      return "其他";
    }

    function paintModels() {
      var q = filter.value.trim().toLowerCase();
      var previous = select.value;
      select.textContent = "";
      select.appendChild(el("option", "", models.length ? "请选择模型" : "还没有模型"));
      select.firstChild.value = "";
      var buckets = {};
      var order = [];
      models.forEach(function (id) {
        if (q && id.toLowerCase().indexOf(q) < 0) return;
        var name = groupName(id);
        if (!buckets[name]) {
          buckets[name] = [];
          order.push(name);
        }
        buckets[name].push(id);
      });
      order.forEach(function (name) {
        var group = document.createElement("optgroup");
        group.label = name;
        buckets[name].forEach(function (id) {
          var option = el("option", "", id);
          option.value = id;
          group.appendChild(option);
        });
        select.appendChild(group);
      });
      if (previous && models.indexOf(previous) >= 0 && (!q || previous.toLowerCase().indexOf(q) >= 0)) {
        select.value = previous;
      } else if (!q && models.length === 1) {
        select.value = models[0];
      }
    }

    function loadModels() {
      var baseUrl = urlInput ? urlInput.value.trim() : "";
      var apiKey = keyInput ? keyInput.value.trim() : "";
      if (!/^https:\/\//i.test(baseUrl) || apiKey.length < 8) {
        setStatus("填写地址和 Key 后自动读取该站模型，也可以手动填写", false);
        return;
      }
      var mark = baseUrl + "\n" + apiKey;
      if (mark === fetchedFor) return;
      var seq = ++loadSeq;
      setStatus("正在读取该站模型…", false);
      select.disabled = true;
      var root = (window.HT && HT.root) || "";
      fetch(root + "api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: baseUrl, apiKey: apiKey })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (seq !== loadSeq) return;
          if (!res.ok || body.error) throw new Error(body.error || "没有拉到模型列表");
          models = body.models || [];
          fetchedFor = mark;
          paintModels();
          setStatus("已读取 " + models.length + " 个模型", false);
          manual.hidden = true;
          manualBtn.textContent = "手动填写";
        });
      }).catch(function (err) {
        if (seq !== loadSeq) return;
        models = [];
        fetchedFor = "";
        paintModels();
        manual.hidden = false;
        manualBtn.textContent = "收起手动填写";
        var message = err && err.message ? err.message : "没有拉到模型列表";
        if (message === "Failed to fetch" || message === "Load failed") {
          message = "没连上检测服务。请用 python server.py 打开本站后再测。";
        }
        setStatus(message, true);
      }).then(function () {
        if (seq === loadSeq) select.disabled = false;
      });
    }

    function scheduleLoad() {
      clearTimeout(loadTimer);
      loadTimer = setTimeout(loadModels, 700);
    }
    if (urlInput) {
      urlInput.addEventListener("input", scheduleLoad);
      urlInput.addEventListener("change", scheduleLoad);
    }
    if (keyInput) {
      keyInput.addEventListener("input", scheduleLoad);
      keyInput.addEventListener("change", scheduleLoad);
    }
    filter.addEventListener("input", paintModels);
    manualBtn.addEventListener("click", function () {
      manual.hidden = !manual.hidden;
      manualBtn.textContent = manual.hidden ? "手动填写" : "收起手动填写";
      if (!manual.hidden) manual.focus();
    });
    paintModels();
    if (urlInput && keyInput && urlInput.value.trim() && keyInput.value.trim().length >= 8) scheduleLoad();
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearReplicaNote(form);
      var baseUrl = urlInput ? urlInput.value.trim() : "";
      var apiKey = keyInput ? keyInput.value.trim() : "";
      var model = selectedModel(form);
      if (!baseUrl || !apiKey || !model) {
        showError(out, model ? "请填写接口地址和临时 Key" : "请先选择模型，或手动填写模型名");
        return;
      }
      if (submit) {
        submit.disabled = true;
        submit.textContent = "检测中…（约 10–45 秒）";
      }
      var step = 0;
      showProgress(out, step);
      var timer = setInterval(function () {
        step = Math.min(step + 1, CHECKS.length - 1);
        showProgress(out, step);
      }, 600);
      var root = (window.HT && HT.root) || "";
      var ctrl = typeof AbortController === "function" ? new AbortController() : null;
      var killer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 120000);
      fetch(root + "api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: baseUrl, apiKey: apiKey, model: model }),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok || body.error) throw new Error(body.error || "检测失败，请稍后重试");
          showReport(out, { domain: domainOf(baseUrl), model: model, time: stamp() }, body);
        });
      }).catch(function (err) {
        var message = err && err.message ? err.message : "检测没有完成";
        if (message === "Failed to fetch" || message === "Load failed" || err.name === "AbortError") {
          message = "没连上检测服务。请用 python server.py 打开本站后再测。";
        }
        showError(out, message);
      }).then(function () {
        clearInterval(timer);
        clearTimeout(killer);
        if (submit) {
          submit.disabled = false;
          submit.textContent = "开始检测 →";
        }
      });
    });
  }

  window.HTVerify = { showReport: showReport };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
