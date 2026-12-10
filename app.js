/* ==========================================================================
   지원금줍줍 — app.js
   data/grants.json 을 읽어 카드 피드를 그립니다.
   - 분야 탭 / 검색(지역·키워드) / 정렬 / D-day 계산 / 마감 지난 공고 자동 숨김 / 공고 요약 복사
   - 공고를 추가하려면 grants.json 의 grants 배열에 객체를 하나 더 넣으면 됩니다.
   ========================================================================== */
(function () {
  "use strict";

  var DATA_URL = "data/grants.json";
  var CATEGORY_LABEL = {
    smallbiz: "소상공인",
    startup: "개인사업자·창업",
    tech: "IT·R&D·고용"
  };

  var state = {
    grants: [],
    category: "all",
    query: "",
    sort: "deadline",
    loaded: false
  };

  var el = {
    feed: document.getElementById("feed"),
    empty: document.getElementById("empty"),
    summary: document.getElementById("summary"),
    today: document.getElementById("todayLabel"),
    updated: document.getElementById("updatedLabel"),
    tabs: document.getElementById("tabs"),
    search: document.getElementById("search"),
    sort: document.getElementById("sort"),
    toast: document.getElementById("toast"),
    nlForm: document.getElementById("newsletterForm"),
    nlNote: document.getElementById("nlNote")
  };

  /* ---------- 날짜 도우미 (모두 한국 시간 기준) ---------- */

  function kstToday() {
    // 브라우저 시간대와 상관없이 한국 날짜(YYYY-MM-DD)를 구합니다.
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
  }

  function toUTC(dateStr) {
    var p = String(dateStr).split("-").map(Number);
    return Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1);
  }

  function daysLeft(deadline, todayStr) {
    return Math.round((toUTC(deadline) - toUTC(todayStr)) / 86400000);
  }

  function formatDate(dateStr) {
    var p = String(dateStr).split("-").map(Number);
    var d = new Date(Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1));
    var week = ["일", "월", "화", "수", "목", "금", "토"][d.getUTCDay()];
    return (p[1] || "") + "." + (p[2] || "") + "(" + week + ")";
  }

  function formatStamp(iso) {
    if (!iso) return "";
    var p = String(iso).slice(0, 16).split(/[-T:]/).map(Number);
    if (p.length < 5) return "";
    return p[0] + ". " + p[1] + ". " + p[2] + ". " + pad(p[3]) + ":" + pad(p[4]);
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function ddayLabel(days) {
    if (days === 0) return "오늘 마감";
    if (days > 0) return "D-" + days;
    return "마감";
  }

  function ddayClass(days) {
    if (days <= 0) return "dday dday--today";
    if (days <= 3) return "dday dday--hot";
    if (days <= 7) return "dday dday--soon";
    return "dday";
  }

  /* ---------- 문자열 안전 처리 ---------- */

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ---------- 카드 마크업 ---------- */

  function cardHTML(g, todayStr) {
    var days = daysLeft(g.deadline, todayStr);
    var cat = CATEGORY_LABEL[g.category] ? g.category : "smallbiz";

    var tags = (Array.isArray(g.tags) ? g.tags : []).slice(0, 4).map(function (t) {
      return '<span class="tag">#' + esc(t) + "</span>";
    }).join("");

    return '<article class="card" id="grant-' + esc(g.id) + '" data-id="' + esc(g.id) + '">' +
      '<div class="card-top">' +
        '<span class="chip chip--' + cat + '">' + esc(CATEGORY_LABEL[cat]) + "</span>" +
        (g.region ? '<span class="region">' + esc(g.region) + "</span>" : "") +
        '<span class="' + ddayClass(days) + '">' + ddayLabel(days) + "</span>" +
      "</div>" +
      '<h2 class="card-title">' + esc(g.title) + "</h2>" +
      '<div class="amount">' + esc(g.amount_tag || "지원 내용 참고") + "</div>" +
      '<dl class="meta">' +
        "<dt>주관</dt><dd>" + esc(g.org) + "</dd>" +
        "<dt>대상</dt><dd>" + esc(g.target) + "</dd>" +
        '<dt>지원</dt><dd class="benefit">' + esc(g.benefit) + "</dd>" +
      "</dl>" +
      (tags ? '<p class="tags">' + tags + "</p>" : "") +
      '<div class="card-foot">' +
        '<p class="deadline">접수 마감 <strong>' + esc(formatDate(g.deadline)) + (g.deadline_time ? " " + esc(g.deadline_time) : "") + "</strong></p>" +
        '<div class="foot-btns">' +
          '<button class="copy-btn" type="button" data-copy-id="' + esc(g.id) + '" aria-label="공고 요약 복사">공고 요약 복사</button>' +
          '<a class="join-btn" href="' + esc(g.url) + '" target="_blank" rel="noopener nofollow">자세히 보기</a>' +
        "</div>" +
      "</div>" +
      '<p class="card-source">출처 ' +
        (g.source_url
          ? '<a href="' + esc(g.source_url) + '" target="_blank" rel="noopener nofollow">' + esc(g.source || "공고 원문") + "</a>"
          : esc(g.source || "공고 원문")) +
        " · " + esc(g.verified || "") + "</p>" +
      '<p class="card-more"><a href="g/' + esc(g.id) + '.html">지원 내용 정리 보기 &rsaquo;</a></p>' +
      "</article>";
  }

  /* ---------- 목록 계산 ---------- */

  function matchesQuery(g, q) {
    if (!q) return true;
    var hay = [
      g.title, g.org, g.region, g.target, g.benefit, g.howto, g.amount_tag, g.category
    ].concat(g.tags || []).join(" ").toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function visibleGrants() {
    var todayStr = kstToday();
    var q = state.query.trim().toLowerCase();

    return state.grants
      .filter(function (g) { return daysLeft(g.deadline, todayStr) >= 0; })
      .filter(function (g) { return state.category === "all" || g.category === state.category; })
      .filter(function (g) { return matchesQuery(g, q); })
      .sort(function (a, b) {
        if (state.sort === "latest") {
          return toUTC(b.open || b.deadline) - toUTC(a.open || a.deadline) ||
                 toUTC(a.deadline) - toUTC(b.deadline);
        }
        return toUTC(a.deadline) - toUTC(b.deadline) ||
               toUTC(b.open || b.deadline) - toUTC(a.open || a.deadline);
      });
  }

  function updateCounts(todayStr) {
    var counts = { all: 0, smallbiz: 0, startup: 0, tech: 0 };
    state.grants.forEach(function (g) {
      if (daysLeft(g.deadline, todayStr) < 0) return;
      counts.all += 1;
      if (counts[g.category] != null) counts[g.category] += 1;
    });
    Object.keys(counts).forEach(function (key) {
      var node = document.querySelector('[data-count="' + key + '"]');
      if (node) node.textContent = String(counts[key]);
    });
    return counts;
  }

  function render() {
    if (!state.loaded) return;

    var todayStr = kstToday();
    var list = visibleGrants();
    var counts = updateCounts(todayStr);

    el.feed.innerHTML = list.map(function (g) { return cardHTML(g, todayStr); }).join("");
    el.empty.hidden = list.length > 0;

    var alive = state.grants.filter(function (g) {
      return daysLeft(g.deadline, todayStr) >= 0;
    });

    var closingSoon = alive.filter(function (g) {
      var d = daysLeft(g.deadline, todayStr);
      return d >= 0 && d <= 7;
    }).length;

    var next = alive
      .sort(function (a, b) { return toUTC(a.deadline) - toUTC(b.deadline); })[0];

    var msg = "지금 신청 가능한 지원사업 <strong>" + counts.all + "건</strong>";
    if (closingSoon) msg += " · 이번 주 마감 <strong>" + closingSoon + "건</strong>";
    if (next) msg += " · 다음 마감 " + esc(formatDate(next.deadline));
    msg += " · " + (state.sort === "latest" ? "최근 등록순" : "마감 임박순");
    el.summary.innerHTML = msg;
  }

  /* ---------- 공고 요약 복사 ---------- */

  function findGrant(id) {
    for (var i = 0; i < state.grants.length; i++) {
      if (state.grants[i].id === id) return state.grants[i];
    }
    return null;
  }

  function summaryText(g) {
    return [
      "[지원금줍줍] " + g.title,
      "· 주관: " + g.org,
      "· 대상: " + g.target,
      "· 지원: " + g.benefit,
      "· 접수 마감: " + g.deadline + (g.deadline_time ? " " + g.deadline_time : "") + (g.open ? " (접수 시작 " + g.open + ")" : ""),
      "· 신청 방법: " + (g.howto || "공고문 참고"),
      "· 문의: " + (g.contact || "공고문 참고"),
      "· 공고 원문: " + g.url,
      "※ 신청 전 공고 원문에서 대상·기간을 다시 확인하세요."
    ].join("\n");
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () {
        return fallbackCopy(text);
      });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  var toastTimer = null;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove("is-visible");
    }, 2200);
  }

  el.feed.addEventListener("click", function (event) {
    var btn = event.target.closest ? event.target.closest(".copy-btn") : null;
    if (!btn) return;

    var g = findGrant(btn.getAttribute("data-copy-id"));
    if (!g) return;

    copyText(summaryText(g)).then(function (ok) {
      if (ok) {
        var original = btn.textContent;
        btn.textContent = "복사됨 ✓";
        btn.classList.add("is-done");
        setTimeout(function () {
          btn.textContent = original;
          btn.classList.remove("is-done");
        }, 1600);
        toast("공고 요약을 복사했습니다. 메모장에 붙여 두세요.");
      } else {
        toast("복사가 막혔습니다. 공고 원문에서 직접 확인해 주세요.");
      }
    });
  });

  /* ---------- 탭 / 검색 / 정렬 ---------- */

  el.tabs.addEventListener("click", function (event) {
    var tab = event.target.closest ? event.target.closest(".tab") : null;
    if (!tab) return;

    state.category = tab.getAttribute("data-category") || "all";
    Array.prototype.forEach.call(el.tabs.querySelectorAll(".tab"), function (node) {
      var active = node === tab;
      node.classList.toggle("is-active", active);
      node.setAttribute("aria-pressed", active ? "true" : "false");
    });
    render();
  });

  el.search.addEventListener("input", function () {
    state.query = el.search.value || "";
    render();
  });

  el.sort.addEventListener("change", function () {
    state.sort = el.sort.value === "latest" ? "latest" : "deadline";
    render();
  });

  /* ---------- 뉴스레터 ---------- */

  el.nlForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var email = document.getElementById("email");
    var value = (email && email.value || "").trim();
    var looksLikeMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

    if (!looksLikeMail) {
      el.nlNote.textContent = "이메일 주소를 다시 확인해 주세요.";
      if (email) email.focus();
      return;
    }
    // TODO: 뉴스레터 서비스를 연결하면 form action 으로 실제 전송합니다. (README 참고)
    el.nlNote.textContent = "구독 폼이 아직 연결되지 않았습니다. " + value + " 로는 아직 발송되지 않습니다.";
    toast("뉴스레터 연결 전입니다. 운영자 안내를 기다려 주세요.");
  });

  /* ---------- 데이터 불러오기 ---------- */

  function showLoadError(message) {
    el.summary.innerHTML = "지원사업을 불러오지 못했습니다.";
    el.feed.innerHTML = "";
    el.empty.hidden = false;
    el.empty.textContent = message;
  }

  fetch(DATA_URL, { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      state.grants = Array.isArray(data.grants) ? data.grants : [];
      state.loaded = true;

      var todayStr = kstToday();
      var p = todayStr.split("-").map(Number);
      el.today.textContent = p[0] + "년 " + p[1] + "월 " + p[2] + "일 " +
        ["일", "월", "화", "수", "목", "금", "토"][new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()] + "요일";

      var stamp = data.site && data.site.updated_at ? formatStamp(data.site.updated_at) : "";
      el.updated.textContent = stamp ? "공고 업데이트 " + stamp : "평일 오전 업데이트";

      render();
    })
    .catch(function (err) {
      showLoadError("data/grants.json 을 읽지 못했습니다(" + err.message + "). 로컬에서 파일을 직접 열었다면 간단한 서버로 열어 주세요: python3 -m http.server");
    });
})();
