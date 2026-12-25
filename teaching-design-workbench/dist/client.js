"use strict";
(() => {
  // teaching-design-workbench/src/api.ts
  var API_BASE = "/teaching-design/api";
  var ApiError = class extends Error {
    constructor(message, status = 0, code = null) {
      super(message);
      this.name = "ApiError";
      this.status = status;
      this.code = code;
    }
  };
  function detailMessage(detail) {
    if (typeof detail === "string" && detail.trim()) return detail;
    if (Array.isArray(detail)) {
      const messages = detail.map((item) => {
        if (item && typeof item === "object" && "msg" in item) {
          return String(item.msg ?? "");
        }
        return "";
      }).filter(Boolean);
      return messages.length ? messages.join("\uFF1B") : "\u8BF7\u6C42\u53C2\u6570\u6821\u9A8C\u5931\u8D25";
    }
    if (detail && typeof detail === "object") {
      const value = detail;
      if (typeof value.message === "string" && value.message.trim()) {
        return value.message;
      }
    }
    return null;
  }
  async function readError(response) {
    let detail = null;
    try {
      const payload = await response.json();
      detail = payload?.detail;
    } catch {
    }
    let code = null;
    if (detail && typeof detail === "object" && "code" in detail) {
      code = String(detail.code ?? "");
    }
    if (response.status === 413) {
      return new ApiError("\u6587\u4EF6\u8D85\u8FC7\u5927\u5C0F\u9650\u5236", response.status, code);
    }
    if (response.status === 502) {
      return new ApiError(
        detailMessage(detail) || "\u6559\u5B66\u8BBE\u8BA1\u540E\u7AEF\u5C1A\u672A\u8FD0\u884C\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002",
        response.status,
        code
      );
    }
    return new ApiError(
      detailMessage(detail) || `\u8BF7\u6C42\u5931\u8D25\uFF08${response.status}\uFF09`,
      response.status,
      code
    );
  }
  function networkError(error) {
    if (error instanceof ApiError) return error;
    return new ApiError(
      "\u65E0\u6CD5\u8FDE\u63A5\u6559\u5B66\u8BBE\u8BA1\u540E\u7AEF\uFF0C\u8BF7\u786E\u8BA4\u672C\u5730 FastAPI \u670D\u52A1\u5DF2\u542F\u52A8\u3002",
      0,
      "NETWORK_ERROR"
    );
  }
  async function requestJson(path, options = {}) {
    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
          accept: "application/json",
          ...options.headers || {}
        }
      });
    } catch (error) {
      throw networkError(error);
    }
    if (!response.ok) throw await readError(response);
    if (response.status === 204) return void 0;
    try {
      return await response.json();
    } catch {
      throw new ApiError("\u540E\u7AEF\u8FD4\u56DE\u4E86\u65E0\u6CD5\u89E3\u6790\u7684\u5185\u5BB9", response.status);
    }
  }
  function jsonBody(method, payload) {
    const hasBody = payload !== void 0;
    return {
      method,
      headers: hasBody ? { "content-type": "application/json" } : void 0,
      body: hasBody ? JSON.stringify(payload) : void 0
    };
  }
  function apiHealth() {
    return requestJson("/health");
  }
  function fetchAIStatus() {
    return requestJson("/ai/status");
  }
  function fetchTextbooks() {
    return requestJson("/textbooks");
  }
  function fetchTextbook(id) {
    return requestJson(`/textbooks/${id}`);
  }
  function uploadTextbook(payload) {
    return requestJson("/textbooks", { method: "POST", body: payload });
  }
  function pauseTextbookParse(id) {
    return requestJson(`/textbooks/${id}/pause`, jsonBody("POST"));
  }
  function resumeTextbookParse(id) {
    return requestJson(`/textbooks/${id}/resume`, jsonBody("POST"));
  }
  function retryTextbookParse(id) {
    return requestJson(`/textbooks/${id}/retry-parse`, jsonBody("POST"));
  }
  async function deleteTextbook(id) {
    await requestJson(`/textbooks/${id}`, { method: "DELETE" });
  }
  function fetchTextbookChapters(textbookId) {
    return requestJson(`/textbooks/${textbookId}/chapters`);
  }
  function pageImageUrl(textbookId, pageNo) {
    return `${API_BASE}/textbooks/${textbookId}/pages/${pageNo}/image`;
  }
  function createLessonPlanSet(chapterId) {
    return requestJson(`/chapters/${chapterId}/lesson-plan-sets`, jsonBody("POST"));
  }
  function fetchLessonPlanSet(setId) {
    return requestJson(`/lesson-plan-sets/${setId}`);
  }
  function retryLessonPlanSet(setId) {
    return requestJson(`/lesson-plan-sets/${setId}/retry`, jsonBody("POST"));
  }
  function selectLessonPlan(setId, planId) {
    return requestJson(
      `/lesson-plan-sets/${setId}/select`,
      jsonBody("POST", { plan_id: planId })
    );
  }
  async function requestBlob(path) {
    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        headers: { accept: "*/*" }
      });
    } catch (error) {
      throw networkError(error);
    }
    if (!response.ok) throw await readError(response);
    return response.blob();
  }
  function exportLessonPlan(planId) {
    return requestBlob(`/lesson-plans/${planId}/export`);
  }
  function updateLessonPlan(planId, payload) {
    return requestJson(`/lesson-plans/${planId}`, jsonBody("PUT", payload));
  }
  function exportLessonPlanSet(setId) {
    return requestBlob(`/lesson-plan-sets/${setId}/export`);
  }
  function getApiErrorMessage(error) {
    if (error instanceof ApiError) return error.message;
    if (error instanceof Error && error.message) return error.message;
    return "\u64CD\u4F5C\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5";
  }
  function isBackendUnavailable(error) {
    return error instanceof ApiError && (error.code === "TEACHING_DESIGN_BACKEND_UNAVAILABLE" || error.code === "NETWORK_ERROR");
  }

  // teaching-design-workbench/src/runtime.ts
  var React = null;
  function setReact(value) {
    React = value;
  }

  // teaching-design-workbench/src/meta.ts
  var STATUS_META = {
    pending: {
      label: "\u5F85\u89E3\u6790",
      tone: "info",
      hint: "\u6587\u4EF6\u5DF2\u4FDD\u5B58\uFF0C\u89E3\u6790\u4EFB\u52A1\u5DF2\u6392\u961F\uFF0C\u901A\u5E38\u51E0\u79D2\u5185\u5F00\u59CB\u3002"
    },
    parsing: {
      label: "\u89E3\u6790\u4E2D",
      tone: "warning",
      hint: "\u6B63\u5728\u8BFB\u53D6\u4E66\u7B7E\u76EE\u5F55\u3001\u9875\u7801\u548C\u6B63\u6587\u7247\u6BB5\uFF0C\u8BF7\u7A0D\u5019\u3002"
    },
    pending_review: {
      label: "\u7AE0\u8282\u5C31\u7EEA",
      tone: "info",
      hint: "\u89E3\u6790\u5B8C\u6210\uFF0C\u53EF\u4EE5\u76F4\u63A5\u67E5\u770B\u7AE0\u8282\u3002"
    },
    completed: {
      label: "\u5DF2\u5B8C\u6210",
      tone: "success",
      hint: "\u89E3\u6790\u5B8C\u6210\uFF0C\u53EF\u4EE5\u67E5\u770B\u7AE0\u8282\u5E76\u751F\u6210\u6559\u5B66\u8BBE\u8BA1\u3002"
    },
    failed: {
      label: "\u5931\u8D25",
      tone: "danger",
      hint: "\u89E3\u6790\u5931\u8D25\uFF0C\u8BF7\u67E5\u770B\u9519\u8BEF\u4FE1\u606F\u3002"
    }
  };
  var STAGE_LABELS = {
    primary: "\u5C0F\u5B66",
    junior: "\u521D\u4E2D",
    senior: "\u9AD8\u4E2D"
  };
  var STAGE_OPTIONS = [
    { value: "primary", label: "\u5C0F\u5B66" },
    { value: "junior", label: "\u521D\u4E2D" },
    { value: "senior", label: "\u9AD8\u4E2D" }
  ];
  var TASK_STATUS_LABELS = {
    queued: "\u5DF2\u6392\u961F",
    running: "\u6267\u884C\u4E2D",
    succeeded: "\u5DF2\u5B8C\u6210",
    failed: "\u5931\u8D25",
    canceled: "\u5DF2\u53D6\u6D88"
  };
  var SUBJECT_OPTIONS = [
    "\u8BED\u6587",
    "\u6570\u5B66",
    "\u82F1\u8BED",
    "\u7269\u7406",
    "\u5316\u5B66",
    "\u751F\u7269",
    "\u5386\u53F2",
    "\u5730\u7406",
    "\u9053\u5FB7\u4E0E\u6CD5\u6CBB",
    "\u79D1\u5B66",
    "\u4FE1\u606F\u79D1\u6280",
    "\u4F53\u80B2\u4E0E\u5065\u5EB7",
    "\u97F3\u4E50",
    "\u7F8E\u672F",
    "\u5176\u4ED6"
  ];
  var EDITION_OPTIONS = [
    "\u4EBA\u6559\u7248",
    "\u5317\u5E08\u5927\u7248",
    "\u534E\u4E1C\u5E08\u5927\u7248",
    "\u82CF\u6559\u7248",
    "\u6D59\u6559\u7248",
    "\u6CAA\u6559\u7248",
    "\u6E58\u6559\u7248",
    "\u6559\u79D1\u7248",
    "\u5916\u7814\u7248",
    "\u8BD1\u6797\u7248",
    "\u5176\u4ED6"
  ];
  var VOLUME_OPTIONS = ["\u4E0A\u518C", "\u4E0B\u518C", "\u5168\u4E00\u518C"];
  var RETRYABLE_PARSE_ERRORS = [
    "TASK_INTERRUPTED",
    "PDF_PARSE_FAILED",
    "PARSE_INTERNAL_ERROR"
  ];
  function stageLabel(stage) {
    return STAGE_LABELS[stage] ?? stage;
  }
  function formatDate(value) {
    if (!value) return "\u2014";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "\u2014";
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(date);
  }
  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "\u2014";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  function shortHash(value) {
    if (!value) return "\u2014";
    return value.slice(0, 12);
  }
  function safeFileName(name) {
    return name.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim() || "download";
  }
  function typeLabel(type) {
    return type === "unit" ? "\u5355\u5143" : type === "chapter" ? "\u7AE0" : "\u8282";
  }

  // teaching-design-workbench/src/i18n.ts
  var LOCALE_NS = "teaching-design-workbench";
  var EN = {
    "\u6559\u6750\u5E93": "Library",
    "\u4E0A\u4F20\u6559\u6750": "Upload textbook",
    "\u4E0A\u4F20\u5E76\u89E3\u6790": "Upload and parse",
    "\u6211\u7684\u6559\u6750": "My textbooks",
    "\u6559\u5B66\u8BBE\u8BA1\u5DE5\u4F5C\u53F0": "Teaching design workbench",
    "\u6559\u5E08\u6559\u5B66\u8BBE\u8BA1\u5E73\u53F0": "Teacher lesson design platform",
    "\u6559\u6750\u5DE5\u4F5C\u53F0 \xB7 \u7B2C\u4E00\u9636\u6BB5": "Lesson workbench \xB7 Phase 1",
    "\u672C\u5730\u5DE5\u4F5C\u533A": "Local workspace",
    "\u6559\u6750\u89E3\u6790 \xB7 \u6559\u5B66\u8BBE\u8BA1 \xB7 \u5BFC\u51FA": "Textbook parsing \xB7 Lesson design \xB7 Export",
    "\u672C\u5730\u5DE5\u4F5C\u53F0": "Local workbench",
    "\u5237\u65B0\u5217\u8868": "Refresh",
    "\u5237\u65B0\u72B6\u6001": "Refresh status",
    "\u6559\u5B66\u8BBE\u8BA1\u5C1A\u672A\u751F\u6210": "No lesson design generated yet",
    "\u8FD4\u56DE\u6559\u6750\u5E93": "Back to library",
    "\u8FD4\u56DE\u6559\u6750": "Back to textbooks",
    "\u67E5\u770B\u7AE0\u8282": "Open chapters",
    "\u67E5\u770B\u72B6\u6001": "Status",
    "\u6682\u505C": "Pause",
    "\u7EE7\u7EED": "Resume",
    "\u5220\u9664": "Delete",
    "\u53D6\u6D88": "Cancel",
    "\u786E\u5B9A\u5220\u9664": "Delete",
    "\u4FDD\u5B58": "Save",
    "\u5173\u95ED": "Close",
    "\u91CD\u8BD5\u751F\u6210": "Retry",
    "\u91CD\u65B0\u751F\u6210": "Regenerate",
    "\u91CD\u65B0\u89E3\u6790": "Parse again",
    "\u7EE7\u7EED\u89E3\u6790": "Resume parsing",
    "\u6682\u505C\u89E3\u6790": "Pause parsing",
    "\u751F\u6210 3 \u5957\u6559\u5B66\u8BBE\u8BA1": "Generate 3 lesson designs",
    "\u5DF2\u9009\u5B9A": "Selected",
    "\u9009\u5B9A\u8FD9\u5957": "Choose this design",
    "\u67E5\u770B\u5B8C\u6574\u8BBE\u8BA1": "View full design",
    "\u6536\u8D77\u8BBE\u8BA1": "Collapse design",
    "\u5BFC\u51FA\u8FD9\u4EFD Word": "Export this Word",
    "\u5BFC\u51FA\u5DF2\u9009\u5B9A": "Export selected",
    "\u5BFC\u51FA\u4E09\u5957": "Export all three",
    "\u6559\u6750\u540D\u79F0": "Textbook title",
    "\u6559\u6750\u6587\u4EF6": "Textbook file",
    "\u5B66\u79D1": "Subject",
    "\u5B66\u6BB5": "Stage",
    "\u7248\u672C": "Edition",
    "\u518C\u6B21": "Volume",
    "\u6388\u6743\u8BF4\u660E": "Rights note",
    "\u6388\u6743\u8BF4\u660E\uFF08\u9009\u586B\uFF09": "Rights note (optional)",
    "\u6211\u786E\u8BA4\u672C\u4EBA\u62E5\u6709\u8BE5\u6559\u6750\u7684\u4F7F\u7528\u6388\u6743\uFF0C\u4EC5\u7528\u4E8E\u672C\u4EBA\u6559\u5B66\u3002": "I confirm I have the right to use this textbook for my own teaching.",
    "\u9009\u62E9\u6587\u4EF6": "Choose file",
    "\u91CD\u65B0\u9009\u62E9": "Choose another",
    "\u7C98\u8D34\u6216\u62D6\u5165\u6559\u6750\u6587\u4EF6": "Drop a textbook file here or click to browse",
    "\u652F\u6301 PDF / DOCX\uFF0C\u5355\u4E2A\u6587\u4EF6\u4E0D\u8D85\u8FC7 100 MB": "PDF or DOCX, up to 100 MB",
    "\u6559\u6750\u6E05\u5355": "Textbook list",
    "\u5168\u90E8\u6559\u6750": "All textbooks",
    "\u5F85\u89E3\u6790": "Pending",
    "\u7AE0\u8282\u5C31\u7EEA": "Chapters ready",
    "\u89E3\u6790\u5931\u8D25": "Failed",
    "\u5DF2\u7ECF\u5B8C\u6210": "Completed",
    "\u6682\u65E0\u6559\u6750": "No textbooks yet",
    "\u4E0A\u4F20\u7B2C\u4E00\u672C\u6559\u6750": "Upload your first textbook",
    "\u6559\u6750\u72B6\u6001": "Textbook status",
    "\u89E3\u6790\u8FDB\u5EA6": "Parsing progress",
    "\u6559\u6750\u6863\u6848": "Textbook file",
    "\u7AE0\u8282\u76EE\u5F55": "Chapters",
    "\u7AE0\u8282\u5185\u5BB9": "Chapter content",
    "\u5F53\u524D\u7AE0\u8282": "Current chapter",
    "\u8FD4\u56DE\u5217\u8868": "Back to list",
    "\u751F\u6210\u65B9\u5F0F": "Generation method",
    "\u4E09\u5957\u6559\u5B66\u8BBE\u8BA1": "Three lesson designs",
    "\u6559\u5B66\u76EE\u6807": "Learning objectives",
    "\u77E5\u8BC6\u4E0E\u6280\u80FD": "Knowledge and skills",
    "\u8FC7\u7A0B\u4E0E\u7D20\u517B": "Process and literacy",
    "\u6559\u5B66\u91CD\u70B9\u4E0E\u96BE\u70B9": "Key points and difficulties",
    "\u91CD\u70B9": "Key points",
    "\u96BE\u70B9": "Difficulties",
    "\u6559\u5B66\u51C6\u5907": "Preparation",
    "\u6559\u5B66\u8FC7\u7A0B": "Teaching process",
    "\u677F\u4E66\u8BBE\u8BA1": "Blackboard design",
    "\u4F5C\u4E1A\u4E0E\u8BC4\u4EF7": "Homework and assessment",
    "\u57FA\u7840\u4F5C\u4E1A": "Basic homework",
    "\u62D3\u5C55\u4F5C\u4E1A": "Extended homework",
    "\u8BC4\u4EF7\u65B9\u5F0F": "Assessment",
    "\u89C6\u9891\u8D44\u6E90": "Video resources",
    "\u6559\u6750\u5F15\u7528": "Textbook citations",
    "\u6559\u6750\u539F\u6587\u7247\u6BB5": "Textbook excerpts",
    "\u539F\u6587\u7247\u6BB5": "Textbook excerpts",
    "\u672C\u65B9\u6848\u672A\u5F15\u7528\u89C6\u9891\u8D44\u6E90\uFF0C\u4E0D\u751F\u6210\u865A\u5047\u94FE\u63A5\u3002": "This design cites no video resources; no placeholder links are generated.",
    "\u5728\u7EBF\u6A21\u578B\u5DF2\u914D\u7F6E": "Online model configured",
    "\u5F53\u524D\u672A\u914D\u7F6E\u5728\u7EBF\u6A21\u578B": "No online model configured",
    "\u751F\u6210\u65F6\u4F1A\u8C03\u7528\u5728\u7EBF\u6A21\u578B": "Online model will be used",
    "\u672C\u5730\u6559\u5B66\u7B56\u7565\u6A21\u677F\u751F\u6210": "Local teaching-strategy template",
    "\u6559\u5B66\u8BBE\u8BA1\u751F\u6210\u5931\u8D25": "Lesson design generation failed",
    "\u6B63\u5728\u751F\u6210\u4E09\u5957\u6559\u5B66\u8BBE\u8BA1\u2026": "Generating three lesson designs\u2026",
    "\u6B63\u5728\u8BFB\u53D6\u6559\u6750\u2026": "Loading textbook\u2026",
    "\u6B63\u5728\u8BFB\u53D6\u7AE0\u8282\u2026": "Loading chapters\u2026",
    "\u6B63\u5728\u8BFB\u53D6\u6559\u6750\u5217\u8868\u2026": "Loading textbooks\u2026",
    "\u8F7D\u5165\u4E2D\u2026": "Loading\u2026",
    "\u5237\u65B0": "Refresh",
    "\u4E0A\u4E00\u6B65": "Previous",
    "\u8BFE\u5802\u7EC6\u8282": "Classroom details",
    "\u6559\u5B66\u8BBE\u8BA1": "Lesson design",
    "\u672C\u5730\u540E\u7AEF\u672A\u8FD0\u884C": "Local backend is not running",
    "\u4E3B\u5BFC\u822A": "Main navigation",
    "\u6559\u6750": "Textbook",
    "\u72B6\u6001": "Status",
    "\u64CD\u4F5C": "Actions",
    "\u4E0A\u4F20\u65F6\u95F4": "Uploaded",
    "\u5B66\u79D1 / \u5B66\u6BB5": "Subject / stage",
    "\u7248\u672C / \u518C\u6B21": "Edition / volume",
    "\u5B66\u4E60\u76EE\u6807": "Learning objectives",
    "\u91CD\u8BD5": "Retry",
    "\u5BFC\u51FA\u5B8C\u6210": "Export complete",
    "\u5217\u8868\u52A0\u8F7D\u5931\u8D25": "Could not load textbooks",
    "\u4E0A\u4F20\u5931\u8D25": "Upload failed",
    "\u72B6\u6001\u8BFB\u53D6\u5931\u8D25": "Could not load status",
    "\u7AE0\u8282\u8BFB\u53D6\u5931\u8D25": "Could not load chapters",
    "\u5DF2\u6682\u505C": "Paused",
    "\u89E3\u6790\u5DF2\u6682\u505C": "Parsing paused",
    "\u6559\u6750\u4E0D\u5B58\u5728\u6216\u5DF2\u88AB\u79FB\u9664": "This textbook does not exist or was removed",
    "\u6CA1\u6709\u8BC6\u522B\u5230\u7AE0\u8282": "No chapters detected",
    "\u8BF7\u9009\u62E9\u4E00\u4E2A\u7AE0\u8282": "Select a chapter",
    "\u5F53\u524D\u7AE0\u8282\uFF1A{title}": "Current chapter: {title}",
    "\u4E0A\u4F20\u5E76\u4FDD\u5B58\u539F\u6587\u4EF6": "Upload and keep the original file",
    "\u89E3\u6790\u6559\u6750\u76EE\u5F55\u4E0E\u6B63\u6587": "Parse the table of contents and text",
    "\u67E5\u770B\u7AE0\u8282\u5E76\u751F\u6210\u6559\u5B66\u8BBE\u8BA1": "Open chapters and generate lesson designs",
    "\u89E3\u6790\u5B8C\u6210\u540E\u76F4\u63A5\u8FDB\u5165\u7AE0\u8282": "Open chapters directly after parsing",
    "\u5DF2\u5B8C\u6210": "Completed",
    "\u89E3\u6790\u4EFB\u52A1\u5DF2\u6392\u961F": "Parsing queued",
    "\u6B63\u5728\u89E3\u6790": "Parsing",
    "\u7CFB\u7EDF\u4F1A\u81EA\u52A8\u8BFB\u53D6\u76EE\u5F55\u548C\u6B63\u6587\uFF0C\u9875\u9762\u6BCF 2 \u79D2\u5237\u65B0\u4E00\u6B21\u3002": "The system reads the table of contents and text automatically; this page refreshes every 2 seconds.",
    "\u6B63\u5728\u8BFB\u53D6\u76EE\u5F55\u3001\u9875\u7801\u548C\u6B63\u6587\u7247\u6BB5\uFF0C\u5B8C\u6210\u540E\u53EF\u76F4\u63A5\u8FDB\u5165\u7AE0\u8282\u3002": "Reading the contents, page numbers, and excerpts. Chapters will be ready when parsing finishes.",
    "\u6559\u6750\u7AE0\u8282": "Textbook chapters",
    "\u7AE0\u8282": "Chapters",
    "\u7247\u6BB5": "Fragments",
    "\u9875": "Pages",
    "\u89E3\u6790\u4EFB\u52A1 #{id}": "Parsing task #{id}",
    "\u521B\u5EFA\u4E8E {time}": "Created at {time}",
    "\u65E0\u56FA\u5B9A\u9875\u7801": "No fixed page numbers",
    "\u89E3\u6790\u5F15\u64CE": "Parse engine",
    "\u539F\u59CB\u6587\u4EF6": "Original file",
    "\u6587\u4EF6\u683C\u5F0F": "File format",
    "\u6587\u4EF6 SHA-256": "File SHA-256",
    "\u672A\u586B\u5199\uFF0C\u5DF2\u52FE\u9009\u6388\u6743\u786E\u8BA4": "Not provided; rights confirmed",
    "\u62D6\u5165\u6559\u6750\u6587\u4EF6\uFF0C\u6216\u70B9\u51FB\u9009\u62E9": "Drop a textbook file here, or click to choose",
    "\u4F8B\u5982\uFF1A\u4EBA\u6559\u7248": "For example: PEP edition",
    "\u4F8B\u5982\uFF1A\u672C\u4EBA\u8D2D\u4E70\u7684\u6B63\u7248\u6559\u6750\uFF0C\u4EC5\u7528\u4E8E\u672C\u4EBA\u6559\u5B66\u3002": "For example: a genuine copy I purchased, for my own teaching.",
    "\u53EF\u7559\u7A7A": "Optional",
    "\u8BF7\u9009\u62E9": "Please choose",
    "\u9009\u62E9\u6216\u586B\u5199\u5B66\u79D1": "Choose or enter a subject",
    "\u7248\u6743\u63D0\u9192": "Copyright reminder",
    "\u89E3\u6790\u4F1A\u81EA\u52A8\u5B8C\u6210": "Parsing runs automatically",
    "\u6B63\u5728\u68C0\u67E5\u672C\u5730\u540E\u7AEF": "Checking the local backend",
    "\u540E\u7AEF\u672A\u8FDE\u63A5": "Backend offline",
    "\u8FDE\u63A5\u4E2D\u2026": "Connecting\u2026",
    "\u672C\u5730\u540E\u7AEF\u5DF2\u8FDE\u63A5": "Local backend connected",
    "\u91CD\u65B0\u8FDE\u63A5": "Reconnect",
    "\u8FD9\u4E2A\u7AE0\u8282\u4E0B\u6CA1\u6709\u8BC6\u522B\u5230\u539F\u6587\u7247\u6BB5": "No textbook excerpts were recognized for this chapter",
    "\u67E5\u770B\u89E3\u6790\u8FDB\u5EA6\u3002\u89E3\u6790\u5B8C\u6210\u540E\u53EF\u4EE5\u76F4\u63A5\u8FDB\u5165\u6559\u6750\u7AE0\u8282\u3002": "Track parsing progress. When parsing finishes you can open the textbook chapters directly.",
    "\u539F\u59CB\u6587\u4EF6\u548C\u6559\u6750\u5143\u6570\u636E\u5DF2\u7ECF\u4FDD\u5B58\u5230\u672C\u5730\u5DE5\u4F5C\u533A\u3002": "The original file and textbook metadata are saved in the local workspace.",
    "\u53EA\u5904\u7406\u672C\u4EBA\u62E5\u6709\u6216\u5DF2\u83B7\u6388\u6743\u7684\u6559\u6750\u3002\u5E73\u53F0\u4E0D\u63D0\u4F9B\u76D7\u7248\u6559\u6750\u4E0B\u8F7D\u3001\u6293\u53D6\u6216\u6279\u91CF\u91C7\u96C6\u529F\u80FD\u3002": "Only textbooks you own or are licensed to use. The platform does not download, scrape, or bulk-collect pirated textbooks.",
    "\u751F\u6210\u65F6\u4F1A\u8C03\u7528\u5728\u7EBF\u6A21\u578B\uFF0C\u5E76\u628A\u6559\u6750\u7247\u6BB5\u4F5C\u4E3A\u552F\u4E00\u4E8B\u5B9E\u6765\u6E90\u3002": "The online model will be called and textbook excerpts are the only source of truth.",
    "\u672C\u5730\u6A21\u677F\u4F1A\u660E\u786E\u6807\u6CE8\u6765\u6E90\u548C\u751F\u6210\u65B9\u5F0F\uFF0C\u4E0D\u5192\u5145\u5728\u7EBF AI\u3002\u914D\u7F6E LLM_API_KEY \u540E\u91CD\u542F\u5373\u53EF\u5207\u6362\u3002": "The local template labels its source and generation method; it does not pretend to be online AI. Set LLM_API_KEY and restart to switch.",
    "\u5728\u7EBF\u6A21\u578B\u5DF2\u7ECF\u914D\u7F6E\uFF0C\u4F46\u672C\u6B21\u8BF7\u6C42\u8D85\u65F6\u6216\u8FD4\u56DE\u5F02\u5E38\uFF1B\u7CFB\u7EDF\u5DF2\u81EA\u52A8\u7528\u672C\u5730\u6A21\u677F\u5B8C\u6210\u3002\u70B9\u51FB\u201C\u91CD\u65B0\u751F\u6210\u201D\u53EF\u91CD\u8BD5\u3002": "An online model is configured, but this request timed out or returned an error; the local template completed the result. Click \u201CRegenerate\u201D to retry.",
    "\u5F53\u524D\u6CA1\u6709\u914D\u7F6E\u5728\u7EBF LLM_API_KEY\uFF0C\u5185\u5BB9\u7531\u672C\u5730\u6559\u5B66\u7B56\u7565\u6A21\u677F\u751F\u6210\uFF1B\u914D\u7F6E\u540E\u4F1A\u81EA\u52A8\u5207\u6362\u4E3A\u5728\u7EBF\u6A21\u578B\u3002": "No online LLM_API_KEY is configured; content was generated by the local teaching-strategy template. Configure a key to switch to the online model.",
    "\u672C\u6B21\u5728\u7EBF\u6A21\u578B\u8C03\u7528\u5931\u8D25\uFF0C\u5DF2\u56DE\u9000\u672C\u5730\u6A21\u677F": "The online model call failed; fell back to the local template",
    "\u7F16\u8F91\u6559\u5B66\u8BBE\u8BA1": "Edit lesson design",
    "\u4FEE\u6539\u4F1A\u4FDD\u5B58\u5230\u672C\u5730\u540E\u7AEF\uFF0C\u5237\u65B0\u540E\u4FDD\u7559\uFF0CWord \u5BFC\u51FA\u4E5F\u4F1A\u4F7F\u7528\u4FEE\u6539\u540E\u7684\u5185\u5BB9\u3002": "Edits are saved to the local backend, persist after refresh, and are used by Word export.",
    "\u57FA\u672C\u4FE1\u606F": "Basic information",
    "\u6559\u5B66\u8BBE\u8BA1\u540D\u79F0": "Lesson design title",
    "\u5EFA\u8BAE\u8BFE\u65F6": "Suggested duration",
    "\u65B9\u6848\u6458\u8981": "Summary",
    "\u4F8B\u5982\uFF1A45\u5206\u949F": "For example: 45 minutes",
    "\u77E5\u8BC6\u76EE\u6807": "Knowledge objectives",
    "\u6280\u80FD\u76EE\u6807": "Skill objectives",
    "\u6BCF\u884C\u4E00\u6761": "One item per line",
    "\u8BF7\u586B\u5199\u6559\u5B66\u8BBE\u8BA1\u6807\u9898": "Please enter a lesson design title",
    "\u8BF7\u586B\u5199\u6BCF\u4E2A\u6559\u5B66\u73AF\u8282\u7684\u540D\u79F0": "Please name every teaching stage",
    "\u8BF7\u586B\u5199\u6709\u6548\u7684\u73AF\u8282\u65F6\u95F4": "Please enter valid minutes for each stage",
    "\u73AF\u8282 {index}": "Stage {index}",
    "\u5220\u9664\u73AF\u8282": "Remove stage",
    "\u6DFB\u52A0\u6559\u5B66\u73AF\u8282": "Add stage",
    "\u73AF\u8282\u540D\u79F0": "Stage name",
    "\u65F6\u95F4\uFF08\u5206\u949F\uFF09": "Minutes",
    "\u6559\u5E08\u6D3B\u52A8": "Teacher activity",
    "\u5B66\u751F\u6D3B\u52A8": "Student activity",
    "\u8BBE\u8BA1\u610F\u56FE": "Rationale",
    "\u73AF\u8282": "Stage",
    "\u65F6\u95F4": "Time",
    "\u4FDD\u5B58\u4FEE\u6539": "Save changes",
    "\u6559\u5B66\u8BBE\u8BA1\u5DF2\u4FDD\u5B58": "Lesson design saved",
    "\u4E09\u5957\u65B9\u6848\u5747\u7531\u5728\u7EBF\u6A21\u578B\u751F\u6210\u3002": "All three designs were generated by the online model."
  };
  var ZH = Object.fromEntries(
    Object.keys(EN).map((key) => [key, key])
  );
  var DICTIONARIES = { zh: ZH, en: EN };
  var current = null;
  function interpolate(text, params) {
    if (!params) return text;
    return text.replace(
      /\{(\w+)\}/g,
      (match, name) => name in params ? String(params[name]) : match
    );
  }
  function setTranslator(translator) {
    current = translator;
  }
  function t(key, params) {
    return interpolate(current ? current(key) : key, params);
  }

  // teaching-design-workbench/src/ui.tsx
  function Icon(props) {
    const size = props.size ?? 18;
    const common = {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: props.strokeWidth ?? 1.8,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true
    };
    switch (props.name) {
      case "book":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Z" }), /* @__PURE__ */ React.createElement("path", { d: "M4 18.5A2.5 2.5 0 0 1 6.5 16H20" }), /* @__PURE__ */ React.createElement("path", { d: "M8 7.5h8M8 11h5" }));
      case "upload":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M12 16V4" }), /* @__PURE__ */ React.createElement("path", { d: "m7.5 8.5 4.5-4.5 4.5 4.5" }), /* @__PURE__ */ React.createElement("path", { d: "M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" }));
      case "library":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("rect", { x: "3.5", y: "4", width: "4", height: "16", rx: "1" }), /* @__PURE__ */ React.createElement("rect", { x: "10", y: "4", width: "4", height: "16", rx: "1" }), /* @__PURE__ */ React.createElement("path", { d: "m16.4 5.2 3.6-1 2.2 15.3-3.6 1z" }));
      case "refresh":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M20 11a8 8 0 0 0-14-4.5L4 8" }), /* @__PURE__ */ React.createElement("path", { d: "M4 4v4h4" }), /* @__PURE__ */ React.createElement("path", { d: "M4 13a8 8 0 0 0 14 4.5l2-1.5" }), /* @__PURE__ */ React.createElement("path", { d: "M20 20v-4h-4" }));
      case "back":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M19 12H5" }), /* @__PURE__ */ React.createElement("path", { d: "m11 18-6-6 6-6" }));
      case "chevron":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "m9 6 6 6-6 6" }));
      case "pause":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M8.5 5v14M15.5 5v14" }));
      case "play":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "m8 5 11 7-11 7V5Z" }));
      case "trash":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M4 7h16" }), /* @__PURE__ */ React.createElement("path", { d: "M9 7V4.5h6V7" }), /* @__PURE__ */ React.createElement("path", { d: "m6.5 7 .8 12.2A1.5 1.5 0 0 0 8.8 20.5h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7" }), /* @__PURE__ */ React.createElement("path", { d: "M10 11v5.5M14 11v5.5" }));
      case "download":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M12 4v12" }), /* @__PURE__ */ React.createElement("path", { d: "m7.5 11.5 4.5 4.5 4.5-4.5" }), /* @__PURE__ */ React.createElement("path", { d: "M5 20h14" }));
      case "file":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M6 2.8h7l5 5V21H6V2.8Z" }), /* @__PURE__ */ React.createElement("path", { d: "M13 2.8V8h5" }), /* @__PURE__ */ React.createElement("path", { d: "M9 12.5h6M9 16h6" }));
      case "check":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "m5 12.5 4.2 4.2L19 7" }));
      case "alert":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M12 4 2.8 20h18.4L12 4Z" }), /* @__PURE__ */ React.createElement("path", { d: "M12 9.5v5" }), /* @__PURE__ */ React.createElement("circle", { cx: "12", cy: "17.2", r: ".7", fill: "currentColor" }));
      case "spark":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "m12 3 1.7 4.7L18.5 9.4l-4.8 1.7L12 15.8l-1.7-4.7L5.5 9.4l4.8-1.7L12 3Z" }), /* @__PURE__ */ React.createElement("path", { d: "m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" }));
      case "link":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("path", { d: "M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" }), /* @__PURE__ */ React.createElement("path", { d: "M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.1-1.1" }));
      case "info":
        return /* @__PURE__ */ React.createElement("svg", { ...common }, /* @__PURE__ */ React.createElement("circle", { cx: "12", cy: "12", r: "9" }), /* @__PURE__ */ React.createElement("path", { d: "M12 11v5" }), /* @__PURE__ */ React.createElement("circle", { cx: "12", cy: "8", r: ".7", fill: "currentColor" }));
    }
  }
  function Button(props) {
    const {
      variant = "secondary",
      size = "md",
      loading = false,
      icon,
      children,
      className,
      disabled,
      ...rest
    } = props;
    const classes = [
      "tdw-btn",
      `tdw-btn--${variant}`,
      `tdw-btn--${size}`,
      loading ? "is-loading" : "",
      className || ""
    ].filter(Boolean).join(" ");
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        ...rest,
        type: rest.type ?? "button",
        className: classes,
        disabled: disabled || loading
      },
      loading ? /* @__PURE__ */ React.createElement("span", { className: "tdw-spinner tdw-spinner--tiny" }) : null,
      !loading && icon ? /* @__PURE__ */ React.createElement(Icon, { name: icon, size: 16 }) : null,
      children ? /* @__PURE__ */ React.createElement("span", { className: "tdw-btn__label" }, children) : null
    );
  }
  function Badge(props) {
    const tone = props.tone ?? "neutral";
    return /* @__PURE__ */ React.createElement("span", { className: `tdw-badge tdw-badge--${tone}` }, props.dot ? /* @__PURE__ */ React.createElement("span", { className: "tdw-badge__dot" }) : null, props.children);
  }
  function StatusPill(props) {
    const meta = STATUS_META[props.status] ?? STATUS_META.pending;
    if (props.paused && (props.status === "pending" || props.status === "parsing")) {
      return /* @__PURE__ */ React.createElement(Badge, { tone: "warning", dot: true }, "\u5DF2\u6682\u505C");
    }
    return /* @__PURE__ */ React.createElement(Badge, { tone: meta.tone, dot: true }, meta.label);
  }
  function Alert(props) {
    const tone = props.tone ?? "info";
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        className: `tdw-alert tdw-alert--${tone}`,
        role: tone === "danger" ? "alert" : "status"
      },
      /* @__PURE__ */ React.createElement("span", { className: "tdw-alert__icon" }, /* @__PURE__ */ React.createElement(Icon, { name: tone === "danger" || tone === "warning" ? "alert" : "info", size: 18 })),
      /* @__PURE__ */ React.createElement("div", { className: "tdw-alert__body" }, props.title ? /* @__PURE__ */ React.createElement("strong", null, props.title) : null, props.children ? /* @__PURE__ */ React.createElement("div", { className: "tdw-alert__text" }, props.children) : null),
      props.action ? /* @__PURE__ */ React.createElement("div", { className: "tdw-alert__action" }, props.action) : null
    );
  }
  function Spinner(props) {
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-loading" }, /* @__PURE__ */ React.createElement("span", { className: "tdw-spinner" }), props.label ? /* @__PURE__ */ React.createElement("span", null, props.label) : null);
  }
  function ProgressBar(props) {
    const value = Math.max(0, Math.min(100, Number(props.value) || 0));
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        className: `tdw-progress tdw-progress--${props.tone ?? "info"}`,
        role: "progressbar",
        "aria-valuemin": 0,
        "aria-valuemax": 100,
        "aria-valuenow": value
      },
      /* @__PURE__ */ React.createElement("span", { style: { width: `${value}%` } })
    );
  }
  function EmptyState(props) {
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-empty" }, /* @__PURE__ */ React.createElement("span", { className: "tdw-empty__icon" }, /* @__PURE__ */ React.createElement(Icon, { name: props.icon ?? "file", size: 28 })), /* @__PURE__ */ React.createElement("strong", null, props.title), props.description ? /* @__PURE__ */ React.createElement("p", null, props.description) : null, props.action ? /* @__PURE__ */ React.createElement("div", { className: "tdw-empty__action" }, props.action) : null);
  }
  function Field(props) {
    return /* @__PURE__ */ React.createElement("label", { className: `tdw-field${props.className ? ` ${props.className}` : ""}` }, /* @__PURE__ */ React.createElement("span", { className: "tdw-field__label" }, props.label, props.required ? /* @__PURE__ */ React.createElement("em", null, "*") : null), props.children, props.error ? /* @__PURE__ */ React.createElement("span", { className: "tdw-field__error" }, props.error) : props.hint ? /* @__PURE__ */ React.createElement("span", { className: "tdw-field__hint" }, props.hint) : null);
  }
  function SectionHeading(props) {
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-pagehead" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-pagehead__copy" }, props.eyebrow ? /* @__PURE__ */ React.createElement("p", { className: "tdw-eyebrow" }, props.eyebrow) : null, /* @__PURE__ */ React.createElement("h1", null, props.title), props.description ? /* @__PURE__ */ React.createElement("p", { className: "tdw-pagehead__lead" }, props.description) : null), props.actions ? /* @__PURE__ */ React.createElement("div", { className: "tdw-pagehead__actions" }, props.actions) : null);
  }
  function PanelHeading(props) {
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-panel-heading" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h2", null, props.title), props.description ? /* @__PURE__ */ React.createElement("p", null, props.description) : null), props.meta ? /* @__PURE__ */ React.createElement("div", { className: "tdw-panel-heading__meta" }, props.meta) : null);
  }

  // teaching-design-workbench/src/PlanEditor.tsx
  function listToText(values) {
    return (values ?? []).join("\n");
  }
  function textToList(value) {
    return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  }
  function stagesToDraft(process) {
    return (process ?? []).map((stage) => ({
      stage: stage.stage ?? "",
      minutes: String(stage.minutes ?? ""),
      teacher: stage.teacher ?? "",
      student: stage.student ?? "",
      intent: stage.intent ?? ""
    }));
  }
  function PlanEditor(props) {
    const plan = props.plan;
    const content = plan.content ?? {};
    const [title, setTitle] = React.useState(plan.title);
    const [summary, setSummary] = React.useState(plan.summary);
    const [duration, setDuration] = React.useState(content.duration ?? "");
    const [knowledge, setKnowledge] = React.useState(
      listToText(content.objectives?.knowledge)
    );
    const [skills, setSkills] = React.useState(listToText(content.objectives?.skills));
    const [attitude, setAttitude] = React.useState(
      listToText(content.objectives?.attitude)
    );
    const [keyPoints, setKeyPoints] = React.useState(listToText(content.key_points));
    const [difficulties, setDifficulties] = React.useState(
      listToText(content.difficulties)
    );
    const [materials, setMaterials] = React.useState(listToText(content.materials));
    const [stages, setStages] = React.useState(
      () => stagesToDraft(content.process)
    );
    const [blackboard, setBlackboard] = React.useState(
      listToText(content.blackboard)
    );
    const [basicHomework, setBasicHomework] = React.useState(
      listToText(content.homework?.basic)
    );
    const [extendedHomework, setExtendedHomework] = React.useState(
      listToText(content.homework?.extended)
    );
    const [assessment, setAssessment] = React.useState(
      listToText(content.assessment)
    );
    const [error, setError] = React.useState("");
    const [saving, setSaving] = React.useState(false);
    function updateStage(index, key, value) {
      setStages(
        (current2) => current2.map(
          (stage, stageIndex) => stageIndex === index ? { ...stage, [key]: value } : stage
        )
      );
    }
    function addStage() {
      setStages((current2) => [
        ...current2,
        { stage: "", minutes: "5", teacher: "", student: "", intent: "" }
      ]);
    }
    function removeStage(index) {
      setStages((current2) => current2.filter((_, stageIndex) => stageIndex !== index));
    }
    async function save() {
      if (!title.trim()) {
        setError(t("\u8BF7\u586B\u5199\u6559\u5B66\u8BBE\u8BA1\u6807\u9898"));
        return;
      }
      const populatedStages = stages.filter(
        (stage) => stage.stage.trim() || stage.teacher.trim() || stage.student.trim() || stage.intent.trim()
      );
      if (populatedStages.some((stage) => !stage.stage.trim())) {
        setError(t("\u8BF7\u586B\u5199\u6BCF\u4E2A\u6559\u5B66\u73AF\u8282\u7684\u540D\u79F0"));
        return;
      }
      const invalidMinutes = populatedStages.some((stage) => {
        const value = Number(stage.minutes);
        return !stage.minutes.trim() || !Number.isFinite(value) || value < 0;
      });
      if (invalidMinutes) {
        setError(t("\u8BF7\u586B\u5199\u6709\u6548\u7684\u73AF\u8282\u65F6\u95F4"));
        return;
      }
      const payload = {
        title: title.trim(),
        summary: summary.trim(),
        content: {
          duration: duration.trim(),
          objectives: {
            knowledge: textToList(knowledge),
            skills: textToList(skills),
            attitude: textToList(attitude)
          },
          key_points: textToList(keyPoints),
          difficulties: textToList(difficulties),
          materials: textToList(materials),
          process: populatedStages.map((stage) => ({
            stage: stage.stage.trim(),
            minutes: Math.max(0, Math.round(Number(stage.minutes))),
            teacher: stage.teacher.trim(),
            student: stage.student.trim(),
            intent: stage.intent.trim()
          })),
          blackboard: textToList(blackboard),
          homework: {
            basic: textToList(basicHomework),
            extended: textToList(extendedHomework)
          },
          assessment: textToList(assessment)
        }
      };
      setSaving(true);
      setError("");
      try {
        const updated = await updateLessonPlan(plan.id, payload);
        props.onSaved(updated);
      } catch (caught) {
        setError(getApiErrorMessage(caught));
      } finally {
        setSaving(false);
      }
    }
    return /* @__PURE__ */ React.createElement("section", { className: "tdw-panel tdw-plan-editor" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-editor__head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("p", { className: "tdw-eyebrow" }, "EDIT LESSON DESIGN"), /* @__PURE__ */ React.createElement("h2", null, t("\u7F16\u8F91\u6559\u5B66\u8BBE\u8BA1"))), /* @__PURE__ */ React.createElement("p", null, t("\u4FEE\u6539\u4F1A\u4FDD\u5B58\u5230\u672C\u5730\u540E\u7AEF\uFF0C\u5237\u65B0\u540E\u4FDD\u7559\uFF0CWord \u5BFC\u51FA\u4E5F\u4F1A\u4F7F\u7528\u4FEE\u6539\u540E\u7684\u5185\u5BB9\u3002"))), error ? /* @__PURE__ */ React.createElement(Alert, { tone: "danger", title: error }) : null, /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-editor__section" }, /* @__PURE__ */ React.createElement("h3", null, t("\u57FA\u672C\u4FE1\u606F")), /* @__PURE__ */ React.createElement("div", { className: "tdw-editor-grid" }, /* @__PURE__ */ React.createElement(Field, { label: t("\u6559\u5B66\u8BBE\u8BA1\u540D\u79F0"), required: true }, /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "tdw-input",
        value: title,
        maxLength: 300,
        onChange: (event) => setTitle(event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u5EFA\u8BAE\u8BFE\u65F6") }, /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "tdw-input",
        value: duration,
        maxLength: 100,
        placeholder: t("\u4F8B\u5982\uFF1A45\u5206\u949F"),
        onChange: (event) => setDuration(event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u65B9\u6848\u6458\u8981"), className: "tdw-span-2" }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: summary,
        onChange: (event) => setSummary(event.target.value)
      }
    )))), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-editor__section" }, /* @__PURE__ */ React.createElement("h3", null, t("\u6559\u5B66\u76EE\u6807")), /* @__PURE__ */ React.createElement("div", { className: "tdw-editor-grid tdw-editor-grid--three" }, /* @__PURE__ */ React.createElement(Field, { label: t("\u77E5\u8BC6\u76EE\u6807"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: knowledge,
        onChange: (event) => setKnowledge(event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u6280\u80FD\u76EE\u6807"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: skills,
        onChange: (event) => setSkills(event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u8FC7\u7A0B\u4E0E\u7D20\u517B"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: attitude,
        onChange: (event) => setAttitude(event.target.value)
      }
    )))), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-editor__section" }, /* @__PURE__ */ React.createElement("h3", null, t("\u6559\u5B66\u91CD\u70B9\u4E0E\u96BE\u70B9")), /* @__PURE__ */ React.createElement("div", { className: "tdw-editor-grid" }, /* @__PURE__ */ React.createElement(Field, { label: t("\u91CD\u70B9"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: keyPoints,
        onChange: (event) => setKeyPoints(event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u96BE\u70B9"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: difficulties,
        onChange: (event) => setDifficulties(event.target.value)
      }
    )))), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-editor__section" }, /* @__PURE__ */ React.createElement("h3", null, t("\u6559\u5B66\u51C6\u5907")), /* @__PURE__ */ React.createElement(Field, { label: t("\u6559\u5B66\u51C6\u5907"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: materials,
        onChange: (event) => setMaterials(event.target.value)
      }
    ))), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-editor__section" }, /* @__PURE__ */ React.createElement("h3", null, t("\u6559\u5B66\u8FC7\u7A0B")), /* @__PURE__ */ React.createElement("div", { className: "tdw-editor-stages" }, stages.map((stage, index) => /* @__PURE__ */ React.createElement("div", { className: "tdw-editor-stage", key: index }, /* @__PURE__ */ React.createElement("div", { className: "tdw-editor-stage__head" }, /* @__PURE__ */ React.createElement("strong", null, t("\u73AF\u8282 {index}", { index: index + 1 })), /* @__PURE__ */ React.createElement(
      Button,
      {
        size: "sm",
        variant: "ghost",
        icon: "trash",
        onClick: () => removeStage(index)
      },
      t("\u5220\u9664\u73AF\u8282")
    )), /* @__PURE__ */ React.createElement("div", { className: "tdw-editor-grid tdw-editor-grid--stage" }, /* @__PURE__ */ React.createElement(Field, { label: t("\u73AF\u8282\u540D\u79F0") }, /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "tdw-input",
        value: stage.stage,
        onChange: (event) => updateStage(index, "stage", event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u65F6\u95F4\uFF08\u5206\u949F\uFF09") }, /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "tdw-input",
        type: "number",
        min: 0,
        max: 600,
        value: stage.minutes,
        onChange: (event) => updateStage(index, "minutes", event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u6559\u5E08\u6D3B\u52A8"), className: "tdw-span-2" }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 2,
        value: stage.teacher,
        onChange: (event) => updateStage(index, "teacher", event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u5B66\u751F\u6D3B\u52A8"), className: "tdw-span-2" }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 2,
        value: stage.student,
        onChange: (event) => updateStage(index, "student", event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u8BBE\u8BA1\u610F\u56FE"), className: "tdw-span-2" }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 2,
        value: stage.intent,
        onChange: (event) => updateStage(index, "intent", event.target.value)
      }
    )))))), /* @__PURE__ */ React.createElement(Button, { icon: "spark", onClick: addStage }, t("\u6DFB\u52A0\u6559\u5B66\u73AF\u8282"))), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-editor__section" }, /* @__PURE__ */ React.createElement("h3", null, t("\u677F\u4E66\u8BBE\u8BA1")), /* @__PURE__ */ React.createElement(Field, { label: t("\u677F\u4E66\u8BBE\u8BA1"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: blackboard,
        onChange: (event) => setBlackboard(event.target.value)
      }
    ))), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-editor__section" }, /* @__PURE__ */ React.createElement("h3", null, t("\u4F5C\u4E1A\u4E0E\u8BC4\u4EF7")), /* @__PURE__ */ React.createElement("div", { className: "tdw-editor-grid tdw-editor-grid--three" }, /* @__PURE__ */ React.createElement(Field, { label: t("\u57FA\u7840\u4F5C\u4E1A"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: basicHomework,
        onChange: (event) => setBasicHomework(event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u62D3\u5C55\u4F5C\u4E1A"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: extendedHomework,
        onChange: (event) => setExtendedHomework(event.target.value)
      }
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u8BC4\u4EF7\u65B9\u5F0F"), hint: t("\u6BCF\u884C\u4E00\u6761") }, /* @__PURE__ */ React.createElement(
      "textarea",
      {
        className: "tdw-input tdw-textarea",
        rows: 3,
        value: assessment,
        onChange: (event) => setAssessment(event.target.value)
      }
    )))), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-editor__actions" }, /* @__PURE__ */ React.createElement(Button, { onClick: props.onCancel, disabled: saving }, t("\u53D6\u6D88")), /* @__PURE__ */ React.createElement(
      Button,
      {
        variant: "primary",
        icon: "check",
        loading: saving,
        onClick: () => void save()
      },
      t("\u4FDD\u5B58\u4FEE\u6539")
    )));
  }

  // teaching-design-workbench/src/ChaptersView.tsx
  var PLAN_SET_STORE_PREFIX = "dsh.teachingDesign.planSet.";
  var CHAPTER_STORE_PREFIX = "dsh.teachingDesign.chapter.";
  function readStoredChapterId(textbookId) {
    try {
      const raw = window.localStorage.getItem(`${CHAPTER_STORE_PREFIX}${textbookId}`);
      const value = Number(raw);
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch {
      return null;
    }
  }
  function rememberChapterId(textbookId, chapterId) {
    try {
      window.localStorage.setItem(`${CHAPTER_STORE_PREFIX}${textbookId}`, String(chapterId));
    } catch {
    }
  }
  function readStoredPlanSetId(chapterId) {
    try {
      const raw = window.localStorage.getItem(`${PLAN_SET_STORE_PREFIX}${chapterId}`);
      const value = Number(raw);
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch {
      return null;
    }
  }
  function rememberPlanSetId(chapterId, setId) {
    try {
      window.localStorage.setItem(`${PLAN_SET_STORE_PREFIX}${chapterId}`, String(setId));
    } catch {
    }
  }
  function forgetPlanSetId(chapterId) {
    try {
      window.localStorage.removeItem(`${PLAN_SET_STORE_PREFIX}${chapterId}`);
    } catch {
    }
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = safeFileName(filename);
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4e3);
  }
  function fragmentLabel(fragment) {
    if (fragment.page_no !== null) {
      return `${t("\u7B2C {page} \u9875", { page: fragment.page_no })} \xB7 ${t("\u5757 {index}", {
        index: fragment.block_index
      })}`;
    }
    try {
      const locator = JSON.parse(fragment.source_locator_json);
      if (locator.kind === "table") {
        return `${t("\u8868\u683C {table}", { table: Number(locator.table_index) + 1 })} \xB7 ${t(
          "\u7B2C {row} \u884C\u7B2C {cell} \u5217",
          {
            row: Number(locator.row_index) + 1,
            cell: Number(locator.cell_index) + 1
          }
        )}`;
      }
      return t("\u6BB5\u843D {index}", { index: Number(locator.paragraph_index) + 1 });
    } catch {
      return t("\u539F\u6587\u7247\u6BB5");
    }
  }
  function PlanDetail(props) {
    const plan = props.plan;
    const content = plan.content ?? {};
    const knowledge = content.objectives?.knowledge ?? [];
    const skills = content.objectives?.skills ?? [];
    const attitude = content.objectives?.attitude ?? [];
    const keyPoints = content.key_points ?? [];
    const difficulties = content.difficulties ?? [];
    const process = content.process ?? [];
    const basicHomework = content.homework?.basic ?? [];
    const extendedHomework = content.homework?.extended ?? [];
    const assessment = content.assessment ?? [];
    const videos = content.video_resources ?? [];
    return /* @__PURE__ */ React.createElement("section", { className: "tdw-panel tdw-plan-expanded" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-detail__meta" }, /* @__PURE__ */ React.createElement(Badge, { tone: "info" }, plan.method_name), /* @__PURE__ */ React.createElement("span", null, content.duration), /* @__PURE__ */ React.createElement("span", { className: "tdw-plan-detail__spacer" }), /* @__PURE__ */ React.createElement(Button, { size: "sm", onClick: props.onEdit }, t("\u7F16\u8F91\u6559\u5B66\u8BBE\u8BA1"))), /* @__PURE__ */ React.createElement("p", { className: "tdw-plan-detail__summary" }, plan.summary), /* @__PURE__ */ React.createElement("h3", null, t("\u6559\u5B66\u76EE\u6807")), /* @__PURE__ */ React.createElement("div", { className: "tdw-objective-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, t("\u77E5\u8BC6\u4E0E\u6280\u80FD")), /* @__PURE__ */ React.createElement("ul", null, [...knowledge, ...skills].map((item, index) => /* @__PURE__ */ React.createElement("li", { key: `${item}-${index}` }, item)))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, t("\u8FC7\u7A0B\u4E0E\u7D20\u517B")), /* @__PURE__ */ React.createElement("ul", null, attitude.map((item, index) => /* @__PURE__ */ React.createElement("li", { key: `${item}-${index}` }, item))))), /* @__PURE__ */ React.createElement("h3", null, t("\u6559\u5B66\u91CD\u70B9\u4E0E\u96BE\u70B9")), /* @__PURE__ */ React.createElement("div", { className: "tdw-objective-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, t("\u91CD\u70B9")), /* @__PURE__ */ React.createElement("ul", null, keyPoints.map((item, index) => /* @__PURE__ */ React.createElement("li", { key: `${item}-${index}` }, item)))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, t("\u96BE\u70B9")), /* @__PURE__ */ React.createElement("ul", null, difficulties.map((item, index) => /* @__PURE__ */ React.createElement("li", { key: `${item}-${index}` }, item))))), /* @__PURE__ */ React.createElement("h3", null, t("\u6559\u5B66\u8FC7\u7A0B")), /* @__PURE__ */ React.createElement("div", { className: "tdw-process-table" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-process-row tdw-process-row--head" }, /* @__PURE__ */ React.createElement("span", null, t("\u73AF\u8282")), /* @__PURE__ */ React.createElement("span", null, t("\u65F6\u95F4")), /* @__PURE__ */ React.createElement("span", null, t("\u6559\u5E08\u6D3B\u52A8")), /* @__PURE__ */ React.createElement("span", null, t("\u5B66\u751F\u6D3B\u52A8")), /* @__PURE__ */ React.createElement("span", null, t("\u8BBE\u8BA1\u610F\u56FE"))), process.map((stage, index) => /* @__PURE__ */ React.createElement("div", { className: "tdw-process-row", key: `${stage.stage}-${index}` }, /* @__PURE__ */ React.createElement("strong", null, stage.stage), /* @__PURE__ */ React.createElement("span", null, stage.minutes, "\u2032"), /* @__PURE__ */ React.createElement("span", null, stage.teacher), /* @__PURE__ */ React.createElement("span", null, stage.student), /* @__PURE__ */ React.createElement("span", null, stage.intent)))), /* @__PURE__ */ React.createElement("h3", null, t("\u4F5C\u4E1A\u4E0E\u8BC4\u4EF7")), /* @__PURE__ */ React.createElement("div", { className: "tdw-objective-grid" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, t("\u57FA\u7840\u4F5C\u4E1A")), /* @__PURE__ */ React.createElement("ul", null, basicHomework.map((item, index) => /* @__PURE__ */ React.createElement("li", { key: `${item}-${index}` }, item))), /* @__PURE__ */ React.createElement("strong", null, t("\u62D3\u5C55\u4F5C\u4E1A")), /* @__PURE__ */ React.createElement("ul", null, extendedHomework.map((item, index) => /* @__PURE__ */ React.createElement("li", { key: `${item}-${index}` }, item)))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, t("\u8BC4\u4EF7\u65B9\u5F0F")), /* @__PURE__ */ React.createElement("ul", null, assessment.map((item, index) => /* @__PURE__ */ React.createElement("li", { key: `${item}-${index}` }, item))))), /* @__PURE__ */ React.createElement("h3", null, t("\u89C6\u9891\u8D44\u6E90")), videos.length ? /* @__PURE__ */ React.createElement("div", { className: "tdw-video-links" }, videos.map((video, index) => /* @__PURE__ */ React.createElement(
      "a",
      {
        key: `${video.url}-${index}`,
        href: video.url,
        target: "_blank",
        rel: "noopener noreferrer"
      },
      video.title,
      video.source ? /* @__PURE__ */ React.createElement("small", null, video.source) : null
    ))) : /* @__PURE__ */ React.createElement("p", { className: "tdw-empty-hint" }, t("\u672C\u65B9\u6848\u672A\u5F15\u7528\u89C6\u9891\u8D44\u6E90\uFF0C\u4E0D\u751F\u6210\u865A\u5047\u94FE\u63A5\u3002")));
  }
  function ChaptersView(props) {
    const [data, setData] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState("");
    const [selectedId, setSelectedId] = React.useState(null);
    const [aiStatus, setAiStatus] = React.useState(null);
    const [planVisible, setPlanVisible] = React.useState(false);
    const [planSet, setPlanSet] = React.useState(null);
    const [planChapterId, setPlanChapterId] = React.useState(null);
    const [planError, setPlanError] = React.useState("");
    const [creating, setCreating] = React.useState(false);
    const [retrying, setRetrying] = React.useState(false);
    const [selectingId, setSelectingId] = React.useState(null);
    const [exportingPlanId, setExportingPlanId] = React.useState(null);
    const [exportingSelected, setExportingSelected] = React.useState(false);
    const [exportingSet, setExportingSet] = React.useState(false);
    const [expandedPlanId, setExpandedPlanId] = React.useState(null);
    const [editingPlanId, setEditingPlanId] = React.useState(null);
    const [planErrorBusy, setPlanErrorBusy] = React.useState(false);
    const planSectionRef = React.useRef(null);
    const planDetailRef = React.useRef(null);
    const restoreSeq = React.useRef(0);
    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await fetchTextbookChapters(props.textbookId);
        setData(result);
        const storedChapterId = readStoredChapterId(props.textbookId);
        const storedChapter = storedChapterId ? result.chapters.find((chapter) => chapter.id === storedChapterId) : void 0;
        const firstWithContent = storedChapter ?? result.chapters.find(
          (chapter) => result.fragments.some((fragment) => fragment.chapter_id === chapter.id)
        ) ?? result.chapters[0];
        setSelectedId(firstWithContent?.id ?? null);
      } catch (caught) {
        setError(getApiErrorMessage(caught));
      } finally {
        setLoading(false);
      }
    }
    React.useEffect(() => {
      void load();
      fetchAIStatus().then(setAiStatus).catch(() => setAiStatus(null));
    }, [props.textbookId]);
    const { flatChapters, chapterMap, childrenMap } = React.useMemo(() => {
      const map = /* @__PURE__ */ new Map();
      const children = /* @__PURE__ */ new Map();
      for (const chapter of data?.chapters ?? []) {
        map.set(chapter.id, chapter);
        const parent = chapter.parent_id ?? null;
        const list = children.get(parent) ?? [];
        list.push(chapter);
        children.set(parent, list);
      }
      children.forEach(
        (list) => list.sort((a, b) => a.order_index - b.order_index)
      );
      const flat = [];
      const walk = (parentId, depth) => {
        for (const chapter of children.get(parentId) ?? []) {
          flat.push({ chapter, depth });
          walk(chapter.id, depth + 1);
        }
      };
      walk(null, 0);
      return { flatChapters: flat, chapterMap: map, childrenMap: children };
    }, [data]);
    const selectedChapter = selectedId === null ? null : chapterMap.get(selectedId) ?? null;
    const pageNumbers = React.useMemo(() => {
      if (!data || !selectedChapter) return [];
      if (data.textbook.file_ext !== "pdf") return [];
      if (selectedChapter.page_start === null || selectedChapter.page_end === null) {
        return [];
      }
      const pages = [];
      for (let page = selectedChapter.page_start; page <= selectedChapter.page_end; page += 1) {
        pages.push(page);
      }
      return pages;
    }, [data, selectedChapter]);
    const selectedFragments = React.useMemo(() => {
      if (!data || selectedId === null) return [];
      const ids = /* @__PURE__ */ new Set();
      const walk = (chapterId) => {
        ids.add(chapterId);
        for (const child of childrenMap.get(chapterId) ?? []) walk(child.id);
      };
      walk(selectedId);
      return data.fragments.filter(
        (fragment) => fragment.chapter_id !== null && ids.has(fragment.chapter_id)
      );
    }, [data, selectedId, childrenMap]);
    const chapterTitle = React.useMemo(() => {
      if (planChapterId === null) return "";
      return chapterMap.get(planChapterId)?.title ?? "";
    }, [chapterMap, planChapterId]);
    const planSetReady = planSet?.status === "succeeded";
    const planSetFailed = planSet?.status === "failed";
    const planWorking = !!planSet && ["queued", "running"].includes(planSet.status);
    const expandedPlan = expandedPlanId === null ? null : planSet?.plans.find((plan) => plan.id === expandedPlanId) ?? null;
    const editingPlan = expandedPlan && expandedPlan.id === editingPlanId ? expandedPlan : null;
    const selectedPlan = planSet?.selected_plan_id ? planSet.plans.find((plan) => plan.id === planSet.selected_plan_id) ?? null : null;
    const providerLabel = planSet ? planSet.provider === "local" ? t("\u672C\u5730\u6559\u5B66\u7B56\u7565\u6A21\u677F\u751F\u6210\uFF08\u672A\u914D\u7F6E\u5728\u7EBF\u6A21\u578B\uFF09") : t("\u5728\u7EBF\u6A21\u578B\uFF1A{model}", {
      model: planSet.model ?? planSet.provider ?? "AI"
    }) : "";
    React.useEffect(() => {
      if (!planSet || !planWorking) return;
      const id = planSet.id;
      const timer = window.setInterval(() => {
        fetchLessonPlanSet(id).then((next) => {
          setPlanSet(next);
          setPlanError("");
        }).catch((caught) => setPlanError(getApiErrorMessage(caught)));
      }, 1200);
      return () => window.clearInterval(timer);
    }, [planSet?.id, planWorking]);
    React.useEffect(() => {
      if (!data || selectedId === null) return;
      const storedId = readStoredPlanSetId(selectedId);
      if (!storedId) return;
      restoreSeq.current += 1;
      const seq = restoreSeq.current;
      let cancelled = false;
      fetchLessonPlanSet(storedId).then((next) => {
        if (cancelled || seq !== restoreSeq.current) return;
        if (next.chapter_id !== selectedId) {
          forgetPlanSetId(selectedId);
          return;
        }
        setPlanChapterId(selectedId);
        setPlanSet(next);
        setPlanVisible(true);
        setPlanError("");
      }).catch((caught) => {
        if (cancelled || seq !== restoreSeq.current) return;
        if (caught instanceof ApiError && caught.status === 404) {
          forgetPlanSetId(selectedId);
        }
      });
      return () => {
        cancelled = true;
      };
    }, [data, selectedId]);
    const pageRange = React.useMemo(() => {
      if (!selectedChapter) return "";
      if (selectedChapter.page_start === null || selectedChapter.page_end === null) {
        return t("\u65E0\u56FA\u5B9A\u9875\u7801");
      }
      if (selectedChapter.page_start === selectedChapter.page_end) {
        return t("\u7B2C {page} \u9875", { page: selectedChapter.page_start });
      }
      return t("\u7B2C {start}\u2013{end} \u9875", {
        start: selectedChapter.page_start,
        end: selectedChapter.page_end
      });
    }, [selectedChapter]);
    function resetPlanState() {
      setPlanVisible(false);
      setPlanSet(null);
      setPlanChapterId(null);
      setPlanError("");
      setExpandedPlanId(null);
      setEditingPlanId(null);
    }
    function toggleDesign(plan) {
      if (editingPlanId !== null) return;
      const nextId = expandedPlanId === plan.id ? null : plan.id;
      setExpandedPlanId(nextId);
      if (nextId !== null) {
        window.setTimeout(() => {
          planDetailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 60);
      }
    }
    function startEditing(plan) {
      setEditingPlanId(plan.id);
    }
    function handlePlanSaved(updated) {
      setPlanSet(
        (current2) => current2 ? {
          ...current2,
          plans: current2.plans.map(
            (plan) => plan.id === updated.id ? updated : plan
          )
        } : current2
      );
      setEditingPlanId(null);
      props.notify("\u6559\u5B66\u8BBE\u8BA1\u5DF2\u4FDD\u5B58", "success");
    }
    function selectChapter(id) {
      setSelectedId(id);
      rememberChapterId(props.textbookId, id);
      resetPlanState();
    }
    async function generatePlans() {
      if (!selectedId) return;
      restoreSeq.current += 1;
      setPlanChapterId(selectedId);
      setPlanSet(null);
      setExpandedPlanId(null);
      setEditingPlanId(null);
      setPlanError("");
      setPlanVisible(true);
      setCreating(true);
      window.setTimeout(() => {
        planSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      try {
        const created = await createLessonPlanSet(selectedId);
        setPlanSet(created);
        rememberPlanSetId(selectedId, created.id);
        props.notify("\u5DF2\u5F00\u59CB\u751F\u6210 3 \u5957\u6559\u5B66\u8BBE\u8BA1", "success");
      } catch (caught) {
        setPlanError(getApiErrorMessage(caught));
      } finally {
        setCreating(false);
      }
    }
    async function retryPlans() {
      if (!planSet) return;
      setRetrying(true);
      setPlanError("");
      try {
        const next = await retryLessonPlanSet(planSet.id);
        setPlanSet(next);
      } catch (caught) {
        setPlanError(getApiErrorMessage(caught));
      } finally {
        setRetrying(false);
      }
    }
    async function retryPlanError() {
      setPlanErrorBusy(true);
      try {
        if (planSet) {
          const next = await fetchLessonPlanSet(planSet.id);
          setPlanSet(next);
          setPlanError("");
        } else {
          await generatePlans();
        }
      } catch (caught) {
        setPlanError(getApiErrorMessage(caught));
      } finally {
        setPlanErrorBusy(false);
      }
    }
    async function choosePlan(plan) {
      if (!planSet) return;
      setSelectingId(plan.id);
      try {
        const next = await selectLessonPlan(planSet.id, plan.id);
        setPlanSet(next);
        props.notify("\u5DF2\u9009\u5B9A\u8FD9\u5957\u6559\u5B66\u8BBE\u8BA1", "success");
      } catch (caught) {
        props.notify(getApiErrorMessage(caught), "error");
      } finally {
        setSelectingId(null);
      }
    }
    async function downloadPlan(plan) {
      setExportingPlanId(plan.id);
      try {
        downloadBlob(await exportLessonPlan(plan.id), `${plan.title}.docx`);
        props.notify("\u5BFC\u51FA\u5B8C\u6210", "success");
      } catch (caught) {
        props.notify(getApiErrorMessage(caught), "error");
      } finally {
        setExportingPlanId(null);
      }
    }
    async function downloadSelected() {
      if (!selectedPlan) return;
      setExportingSelected(true);
      try {
        downloadBlob(await exportLessonPlan(selectedPlan.id), `${selectedPlan.title}.docx`);
        props.notify("\u5BFC\u51FA\u5B8C\u6210", "success");
      } catch (caught) {
        props.notify(getApiErrorMessage(caught), "error");
      } finally {
        setExportingSelected(false);
      }
    }
    async function downloadSet() {
      if (!planSet) return;
      setExportingSet(true);
      try {
        downloadBlob(
          await exportLessonPlanSet(planSet.id),
          `${chapterTitle}_\u4E09\u5957\u6559\u5B66\u8BBE\u8BA1.docx`
        );
        props.notify("\u5BFC\u51FA\u5B8C\u6210", "success");
      } catch (caught) {
        props.notify(getApiErrorMessage(caught), "error");
      } finally {
        setExportingSet(false);
      }
    }
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-page tdw-page--chapters" }, /* @__PURE__ */ React.createElement(
      SectionHeading,
      {
        eyebrow: "TEXTBOOK CHAPTERS",
        title: data?.textbook.title ?? t("\u6559\u6750\u7AE0\u8282"),
        description: t(
          "\u70B9\u51FB\u5DE6\u4FA7\u7AE0\u8282\u67E5\u770B\u6559\u6750\u9875\u9762\u622A\u56FE\uFF0C\u5728\u53F3\u4E0B\u65B9\u76F4\u63A5\u751F\u6210\u6559\u5B66\u8BBE\u8BA1\u3002"
        ),
        actions: /* @__PURE__ */ React.createElement(Button, { icon: "back", onClick: props.onBack }, t("\u8FD4\u56DE\u6559\u6750\u5E93"))
      }
    ), error ? /* @__PURE__ */ React.createElement(
      Alert,
      {
        tone: "danger",
        title: t("\u7AE0\u8282\u8BFB\u53D6\u5931\u8D25"),
        action: /* @__PURE__ */ React.createElement(Button, { size: "sm", icon: "refresh", onClick: () => void load() }, t("\u91CD\u8BD5"))
      },
      error
    ) : null, loading && !data ? /* @__PURE__ */ React.createElement("div", { className: "tdw-panel tdw-loading-panel" }, /* @__PURE__ */ React.createElement(Spinner, { label: t("\u6B63\u5728\u8BFB\u53D6\u7AE0\u8282\u2026") })) : null, data ? /* @__PURE__ */ React.createElement("div", { className: "tdw-chapter-layout" }, /* @__PURE__ */ React.createElement("aside", { className: "tdw-panel tdw-chapter-nav" }, /* @__PURE__ */ React.createElement(
      PanelHeading,
      {
        title: t("\u7AE0\u8282\u76EE\u5F55"),
        description: t("\u5171 {count} \u4E2A\u8282\u70B9", {
          count: data.chapters.length
        })
      }
    ), /* @__PURE__ */ React.createElement("div", { className: "tdw-chapter-list" }, flatChapters.map(({ chapter, depth }) => /* @__PURE__ */ React.createElement(
      "button",
      {
        key: chapter.id,
        type: "button",
        className: `tdw-chapter-item${selectedId === chapter.id ? " is-active" : ""}`,
        style: { paddingLeft: `${10 + depth * 14}px` },
        onClick: () => selectChapter(chapter.id)
      },
      /* @__PURE__ */ React.createElement("span", { className: `tdw-chapter-type tdw-chapter-type--${chapter.node_type}` }, typeLabel(chapter.node_type)),
      /* @__PURE__ */ React.createElement("span", { className: "tdw-chapter-item__text", title: chapter.title }, chapter.title)
    )), !flatChapters.length ? /* @__PURE__ */ React.createElement(EmptyState, { icon: "book", title: t("\u6CA1\u6709\u8BC6\u522B\u5230\u7AE0\u8282") }) : null)), /* @__PURE__ */ React.createElement("main", { className: "tdw-panel tdw-chapter-main" }, selectedChapter ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "tdw-chapter-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("p", { className: "tdw-eyebrow" }, typeLabel(selectedChapter.node_type), " \xB7", " ", stageLabel(data.textbook.stage)), /* @__PURE__ */ React.createElement("h2", null, selectedChapter.title), /* @__PURE__ */ React.createElement("p", { className: "tdw-chapter-meta" }, pageRange, " \xB7", " ", pageNumbers.length ? t("{count} \u9875\u6559\u6750\u622A\u56FE", { count: pageNumbers.length }) : t("{count} \u6761\u6559\u6750\u539F\u6587", { count: selectedFragments.length })))), pageNumbers.length ? /* @__PURE__ */ React.createElement("div", { className: "tdw-page-images" }, pageNumbers.map((pageNo) => /* @__PURE__ */ React.createElement("figure", { className: "tdw-page-image", key: pageNo }, /* @__PURE__ */ React.createElement("figcaption", null, t("\u7B2C {page} \u9875", { page: pageNo })), /* @__PURE__ */ React.createElement(
      "a",
      {
        href: pageImageUrl(props.textbookId, pageNo),
        target: "_blank",
        rel: "noopener noreferrer"
      },
      /* @__PURE__ */ React.createElement(
        "img",
        {
          src: pageImageUrl(props.textbookId, pageNo),
          alt: `${selectedChapter.title}${t("\u7B2C {page} \u9875", {
            page: pageNo
          })}`,
          loading: "lazy"
        }
      )
    )))) : /* @__PURE__ */ React.createElement("div", { className: "tdw-fragment-scroll" }, selectedFragments.map((fragment) => /* @__PURE__ */ React.createElement("article", { className: "tdw-fragment", key: fragment.id }, /* @__PURE__ */ React.createElement("div", { className: "tdw-fragment__meta" }, /* @__PURE__ */ React.createElement("span", null, fragmentLabel(fragment)), /* @__PURE__ */ React.createElement(Badge, { tone: "neutral" }, fragment.block_type)), /* @__PURE__ */ React.createElement("p", null, fragment.text))), !selectedFragments.length ? /* @__PURE__ */ React.createElement(
      EmptyState,
      {
        icon: "file",
        title: t("\u8FD9\u4E2A\u7AE0\u8282\u4E0B\u6CA1\u6709\u8BC6\u522B\u5230\u539F\u6587\u7247\u6BB5")
      }
    ) : null), /* @__PURE__ */ React.createElement("div", { className: "tdw-chapter-footer" }, /* @__PURE__ */ React.createElement("span", { className: "tdw-chapter-footer__label" }, t("\u5F53\u524D\u7AE0\u8282\uFF1A{title}", { title: selectedChapter.title })), /* @__PURE__ */ React.createElement(
      Button,
      {
        variant: "primary",
        size: "lg",
        icon: "spark",
        loading: creating || planWorking,
        disabled: !pageNumbers.length && !selectedFragments.length || creating || planWorking,
        onClick: () => void generatePlans()
      },
      t("\u751F\u6210 3 \u5957\u6559\u5B66\u8BBE\u8BA1")
    )), planVisible ? /* @__PURE__ */ React.createElement("section", { className: "tdw-plan-inline", ref: planSectionRef }, /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-inline__head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("p", { className: "tdw-eyebrow" }, "LESSON DESIGN"), /* @__PURE__ */ React.createElement("h2", null, chapterTitle ? t("{title} \xB7 \u4E09\u5957\u6559\u5B66\u8BBE\u8BA1", {
      title: chapterTitle
    }) : t("\u4E09\u5957\u6559\u5B66\u8BBE\u8BA1")))), planError ? /* @__PURE__ */ React.createElement(
      Alert,
      {
        tone: "danger",
        title: planError,
        action: /* @__PURE__ */ React.createElement(
          Button,
          {
            size: "sm",
            variant: "primary",
            loading: planErrorBusy,
            onClick: () => void retryPlanError()
          },
          t("\u91CD\u8BD5")
        )
      }
    ) : null, !planSet && aiStatus ? /* @__PURE__ */ React.createElement(
      Alert,
      {
        tone: aiStatus.configured ? "success" : "warning",
        title: aiStatus.configured ? t("\u5728\u7EBF\u6A21\u578B\u5DF2\u914D\u7F6E\uFF1A{model}", {
          model: aiStatus.model
        }) : t("\u5F53\u524D\u672A\u914D\u7F6E\u5728\u7EBF\u6A21\u578B\uFF0C\u5C06\u4F7F\u7528\u672C\u5730\u6559\u5B66\u7B56\u7565\u6A21\u677F\u751F\u6210")
      },
      aiStatus.configured ? t("\u751F\u6210\u65F6\u4F1A\u8C03\u7528\u5728\u7EBF\u6A21\u578B\uFF0C\u5E76\u628A\u6559\u6750\u7247\u6BB5\u4F5C\u4E3A\u552F\u4E00\u4E8B\u5B9E\u6765\u6E90\u3002") : t(
        "\u672C\u5730\u6A21\u677F\u4F1A\u660E\u786E\u6807\u6CE8\u6765\u6E90\u548C\u751F\u6210\u65B9\u5F0F\uFF0C\u4E0D\u5192\u5145\u5728\u7EBF AI\u3002\u914D\u7F6E LLM_API_KEY \u540E\u91CD\u542F\u5373\u53EF\u5207\u6362\u3002"
      )
    ) : null, creating && !planSet ? /* @__PURE__ */ React.createElement("div", { className: "tdw-panel tdw-loading-panel" }, /* @__PURE__ */ React.createElement(Spinner, { label: t("\u6B63\u5728\u751F\u6210\u4E09\u5957\u6559\u5B66\u8BBE\u8BA1\u2026") })) : planWorking ? /* @__PURE__ */ React.createElement("div", { className: "tdw-panel tdw-loading-panel" }, /* @__PURE__ */ React.createElement(Spinner, { label: t("\u6B63\u5728\u751F\u6210\u4E09\u5957\u6559\u5B66\u8BBE\u8BA1\u2026") })) : null, planSetFailed ? /* @__PURE__ */ React.createElement(
      Alert,
      {
        tone: "danger",
        title: planSet?.error_message || t("\u6559\u5B66\u8BBE\u8BA1\u751F\u6210\u5931\u8D25"),
        action: /* @__PURE__ */ React.createElement(
          Button,
          {
            size: "sm",
            variant: "primary",
            loading: retrying,
            onClick: () => void retryPlans()
          },
          t("\u91CD\u8BD5\u751F\u6210")
        )
      },
      planSet?.error_code ? /* @__PURE__ */ React.createElement("span", { className: "tdw-code" }, planSet.error_code) : null
    ) : null, planSetReady && planSet ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
      Alert,
      {
        tone: planSet.provider === "local" ? "warning" : "success",
        title: planSet.provider === "local" ? aiStatus?.configured ? t("\u672C\u6B21\u5728\u7EBF\u6A21\u578B\u8C03\u7528\u5931\u8D25\uFF0C\u5DF2\u56DE\u9000\u672C\u5730\u6A21\u677F") : t("\u672C\u5730\u6559\u5B66\u7B56\u7565\u6A21\u677F\u751F\u6210\uFF08\u672A\u914D\u7F6E\u5728\u7EBF\u6A21\u578B\uFF09") : providerLabel
      },
      planSet.provider === "local" ? aiStatus?.configured ? t(
        "\u5728\u7EBF\u6A21\u578B\u5DF2\u7ECF\u914D\u7F6E\uFF0C\u4F46\u672C\u6B21\u8BF7\u6C42\u8D85\u65F6\u6216\u8FD4\u56DE\u5F02\u5E38\uFF1B\u7CFB\u7EDF\u5DF2\u81EA\u52A8\u7528\u672C\u5730\u6A21\u677F\u5B8C\u6210\u3002\u70B9\u51FB\u201C\u91CD\u65B0\u751F\u6210\u201D\u53EF\u91CD\u8BD5\u3002"
      ) : t(
        "\u5F53\u524D\u6CA1\u6709\u914D\u7F6E\u5728\u7EBF LLM_API_KEY\uFF0C\u5185\u5BB9\u7531\u672C\u5730\u6559\u5B66\u7B56\u7565\u6A21\u677F\u751F\u6210\uFF1B\u914D\u7F6E\u540E\u4F1A\u81EA\u52A8\u5207\u6362\u4E3A\u5728\u7EBF\u6A21\u578B\u3002"
      ) : t("\u4E09\u5957\u65B9\u6848\u5747\u7531\u5728\u7EBF\u6A21\u578B\u751F\u6210\u3002")
    ), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-toolbar" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-toolbar__note" }, t("\u65B9\u6CD5\uFF1A\u63A2\u7A76\u5F0F\u3001\u4EFB\u52A1\u9A71\u52A8\u4E0E\u5408\u4F5C\u5B66\u4E60\u3001\u60C5\u5883\u6559\u5B66\u4E0E\u95EE\u9898\u94FE")), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-toolbar__actions" }, /* @__PURE__ */ React.createElement(
      Button,
      {
        size: "sm",
        disabled: !selectedPlan || editingPlanId !== null,
        loading: exportingSelected,
        icon: "download",
        onClick: () => void downloadSelected()
      },
      t("\u5BFC\u51FA\u5DF2\u9009\u5B9A")
    ), /* @__PURE__ */ React.createElement(
      Button,
      {
        size: "sm",
        disabled: editingPlanId !== null,
        loading: exportingSet,
        icon: "download",
        onClick: () => void downloadSet()
      },
      t("\u5BFC\u51FA\u4E09\u5957")
    ), /* @__PURE__ */ React.createElement(
      Button,
      {
        size: "sm",
        variant: "ghost",
        disabled: editingPlanId !== null,
        loading: creating,
        onClick: () => void generatePlans()
      },
      t("\u91CD\u65B0\u751F\u6210")
    ))), /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-grid" }, planSet.plans.map((plan, index) => /* @__PURE__ */ React.createElement(
      "article",
      {
        key: plan.id,
        className: `tdw-panel tdw-plan-card${planSet.selected_plan_id === plan.id ? " is-selected" : ""}`
      },
      /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-card__top" }, /* @__PURE__ */ React.createElement("span", { className: "tdw-plan-card__index" }, "0", index + 1), /* @__PURE__ */ React.createElement(Badge, { tone: "info" }, plan.method_name)),
      planSet.selected_plan_id === plan.id ? /* @__PURE__ */ React.createElement("span", { className: "tdw-plan-card__selected" }, /* @__PURE__ */ React.createElement(Icon, { name: "check", size: 13 }), t("\u5DF2\u9009\u5B9A")) : null,
      /* @__PURE__ */ React.createElement("h2", null, plan.title),
      /* @__PURE__ */ React.createElement("p", { className: "tdw-plan-card__summary" }, plan.summary),
      /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-card__meta" }, /* @__PURE__ */ React.createElement("span", null, t("{count} \u4E2A\u6559\u5B66\u73AF\u8282", {
        count: plan.content?.process?.length ?? 0
      }))),
      /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-card__objective" }, /* @__PURE__ */ React.createElement("strong", null, t("\u5B66\u4E60\u76EE\u6807")), /* @__PURE__ */ React.createElement("p", null, plan.content?.objectives?.knowledge?.[0]), /* @__PURE__ */ React.createElement("p", null, plan.content?.objectives?.skills?.[0])),
      /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-card__actions" }, /* @__PURE__ */ React.createElement(
        Button,
        {
          disabled: editingPlanId !== null,
          onClick: () => toggleDesign(plan)
        },
        expandedPlanId === plan.id ? t("\u6536\u8D77\u8BBE\u8BA1") : t("\u67E5\u770B\u5B8C\u6574\u8BBE\u8BA1")
      ), /* @__PURE__ */ React.createElement(
        Button,
        {
          disabled: editingPlanId !== null,
          variant: planSet.selected_plan_id === plan.id ? "success" : "primary",
          loading: selectingId === plan.id,
          onClick: () => void choosePlan(plan)
        },
        planSet.selected_plan_id === plan.id ? t("\u5DF2\u9009\u5B9A") : t("\u9009\u5B9A\u8FD9\u5957")
      ))
    ))), editingPlan ? /* @__PURE__ */ React.createElement("div", { ref: planDetailRef, className: "tdw-plan-detail-wrap" }, /* @__PURE__ */ React.createElement(
      PlanEditor,
      {
        key: editingPlan.id,
        plan: editingPlan,
        onCancel: () => setEditingPlanId(null),
        onSaved: handlePlanSaved
      }
    )) : expandedPlan ? /* @__PURE__ */ React.createElement("div", { ref: planDetailRef, className: "tdw-plan-detail-wrap" }, /* @__PURE__ */ React.createElement(
      PlanDetail,
      {
        plan: expandedPlan,
        onEdit: () => startEditing(expandedPlan)
      }
    )) : null, expandedPlan && !editingPlan ? /* @__PURE__ */ React.createElement("div", { className: "tdw-plan-collection" }, /* @__PURE__ */ React.createElement(
      Button,
      {
        variant: "primary",
        icon: "download",
        loading: exportingPlanId === expandedPlan.id,
        onClick: () => void downloadPlan(expandedPlan)
      },
      t("\u5BFC\u51FA\u8FD9\u4EFD Word")
    )) : null) : null, !planSet && !creating && !planError ? /* @__PURE__ */ React.createElement("div", { className: "tdw-panel tdw-loading-panel" }, /* @__PURE__ */ React.createElement(Spinner, { label: t("\u6559\u5B66\u8BBE\u8BA1\u5C1A\u672A\u751F\u6210") })) : null) : null) : /* @__PURE__ */ React.createElement(EmptyState, { icon: "book", title: t("\u8BF7\u9009\u62E9\u4E00\u4E2A\u7AE0\u8282") }))) : null);
  }

  // teaching-design-workbench/src/LibraryView.tsx
  function LibraryView(props) {
    const [textbooks, setTextbooks] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState("");
    const [busy, setBusy] = React.useState(null);
    async function load() {
      setLoading(true);
      setError("");
      try {
        setTextbooks(await fetchTextbooks());
      } catch (caught) {
        setError(getApiErrorMessage(caught));
      } finally {
        setLoading(false);
      }
    }
    React.useEffect(() => {
      void load();
    }, [props.reloadKey]);
    const summary = React.useMemo(() => {
      const pending = textbooks.filter(
        (item) => ["pending", "parsing"].includes(item.status)
      ).length;
      const ready = textbooks.filter(
        (item) => ["pending_review", "completed"].includes(item.status)
      ).length;
      const failed = textbooks.filter((item) => item.status === "failed").length;
      return [
        { label: t("\u5168\u90E8\u6559\u6750"), value: textbooks.length, tone: "neutral" },
        { label: t("\u5F85\u89E3\u6790"), value: pending, tone: "warning" },
        { label: t("\u7AE0\u8282\u5C31\u7EEA"), value: ready, tone: "info" },
        { label: t("\u89E3\u6790\u5931\u8D25"), value: failed, tone: "danger" }
      ];
    }, [textbooks]);
    async function togglePause(row) {
      setBusy({ id: row.id, kind: "pause" });
      try {
        if (row.parse_paused) {
          await resumeTextbookParse(row.id);
          props.notify("\u5DF2\u7EE7\u7EED\u89E3\u6790", "success");
        } else {
          await pauseTextbookParse(row.id);
          props.notify("\u5DF2\u6682\u505C\u89E3\u6790", "info");
        }
        await load();
      } catch (caught) {
        props.notify(getApiErrorMessage(caught), "error");
      } finally {
        setBusy(null);
      }
    }
    async function remove(row) {
      const confirmed = window.confirm(
        `\u786E\u5B9A\u5220\u9664\u300A${row.title}\u300B\u5417\uFF1F\u539F\u6587\u4EF6\u3001\u7AE0\u8282\u3001\u6559\u5B66\u8BBE\u8BA1\u548C\u8BFE\u4EF6\u8BB0\u5F55\u90FD\u4F1A\u4E00\u5E76\u5220\u9664\u3002`
      );
      if (!confirmed) return;
      setBusy({ id: row.id, kind: "delete" });
      try {
        await deleteTextbook(row.id);
        props.notify("\u6559\u6750\u5DF2\u5220\u9664", "success");
        await load();
      } catch (caught) {
        props.notify(getApiErrorMessage(caught), "error");
      } finally {
        setBusy(null);
      }
    }
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-page tdw-page--library" }, /* @__PURE__ */ React.createElement(
      SectionHeading,
      {
        eyebrow: "TEXTBOOK LIBRARY",
        title: t("\u6211\u7684\u6559\u6750"),
        description: t(
          "\u4E0A\u4F20\u672C\u4EBA\u62E5\u6709\u6216\u5DF2\u83B7\u6388\u6743\u7684\u6559\u6750\uFF0C\u7CFB\u7EDF\u4F1A\u4FDD\u5B58\u539F\u59CB\u6587\u4EF6\u5E76\u521B\u5EFA\u89E3\u6790\u4EFB\u52A1\u3002"
        ),
        actions: /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(Button, { icon: "refresh", loading, onClick: () => void load() }, t("\u5237\u65B0\u5217\u8868")), /* @__PURE__ */ React.createElement(Button, { variant: "primary", icon: "upload", onClick: props.onUpload }, t("\u4E0A\u4F20\u6559\u6750")))
      }
    ), /* @__PURE__ */ React.createElement("div", { className: "tdw-stat-grid" }, summary.map((item) => /* @__PURE__ */ React.createElement("div", { key: item.label, className: `tdw-stat tdw-stat--${item.tone}` }, /* @__PURE__ */ React.createElement("span", null, item.label), /* @__PURE__ */ React.createElement("strong", null, item.value)))), error ? /* @__PURE__ */ React.createElement(
      Alert,
      {
        tone: "danger",
        title: isBackendUnavailable(error) ? t("\u672C\u5730\u540E\u7AEF\u672A\u8FD0\u884C") : t("\u5217\u8868\u52A0\u8F7D\u5931\u8D25"),
        action: /* @__PURE__ */ React.createElement(Button, { size: "sm", icon: "refresh", onClick: () => void load() }, t("\u91CD\u8BD5"))
      },
      error
    ) : null, /* @__PURE__ */ React.createElement("section", { className: "tdw-panel tdw-table-panel" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-panel-heading" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h2", null, t("\u6559\u6750\u6E05\u5355")), /* @__PURE__ */ React.createElement("p", null, t("\u5171 {count} \u672C\uFF0C\u6309\u4E0A\u4F20\u65F6\u95F4\u5012\u5E8F\u6392\u5217\u3002", { count: textbooks.length })))), loading && !textbooks.length && !error ? /* @__PURE__ */ React.createElement(Spinner, { label: t("\u6B63\u5728\u8BFB\u53D6\u6559\u6750\u5217\u8868\u2026") }) : textbooks.length ? /* @__PURE__ */ React.createElement("div", { className: "tdw-table-wrap" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-table tdw-table--library", role: "table" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-table__head", role: "row" }, /* @__PURE__ */ React.createElement("span", { role: "columnheader" }, t("\u6559\u6750")), /* @__PURE__ */ React.createElement("span", { role: "columnheader" }, t("\u5B66\u79D1 / \u5B66\u6BB5")), /* @__PURE__ */ React.createElement("span", { role: "columnheader" }, t("\u7248\u672C / \u518C\u6B21")), /* @__PURE__ */ React.createElement("span", { role: "columnheader" }, t("\u72B6\u6001")), /* @__PURE__ */ React.createElement("span", { role: "columnheader" }, t("\u4E0A\u4F20\u65F6\u95F4")), /* @__PURE__ */ React.createElement("span", { role: "columnheader" }, t("\u64CD\u4F5C"))), textbooks.map((row) => /* @__PURE__ */ React.createElement("div", { className: "tdw-table__row", role: "row", key: row.id }, /* @__PURE__ */ React.createElement("div", { className: "tdw-book-cell", role: "cell" }, /* @__PURE__ */ React.createElement("span", { className: "tdw-book-cover" }, (row.subject || "\u4E66").slice(0, 1)), /* @__PURE__ */ React.createElement("span", { className: "tdw-book-cell__text" }, /* @__PURE__ */ React.createElement("strong", { title: row.title }, row.title), /* @__PURE__ */ React.createElement("small", { title: row.original_filename }, row.original_filename, " \xB7 ", formatFileSize(row.file_size_bytes)))), /* @__PURE__ */ React.createElement("div", { className: "tdw-stacked-cell", role: "cell" }, /* @__PURE__ */ React.createElement("span", null, row.subject), /* @__PURE__ */ React.createElement("small", null, stageLabel(row.stage))), /* @__PURE__ */ React.createElement("div", { className: "tdw-stacked-cell", role: "cell" }, /* @__PURE__ */ React.createElement("span", null, row.edition), /* @__PURE__ */ React.createElement("small", null, row.volume)), /* @__PURE__ */ React.createElement("div", { className: "tdw-table__status", role: "cell" }, /* @__PURE__ */ React.createElement(StatusPill, { status: row.status, paused: row.parse_paused }), row.page_count ? /* @__PURE__ */ React.createElement("small", null, t("{count} \u9875", { count: row.page_count })) : null), /* @__PURE__ */ React.createElement("span", { className: "tdw-muted", role: "cell" }, formatDate(row.created_at)), /* @__PURE__ */ React.createElement("div", { className: "tdw-row-actions", role: "cell" }, ["pending_review", "completed"].includes(row.status) ? /* @__PURE__ */ React.createElement(
      Button,
      {
        size: "sm",
        variant: "soft",
        onClick: () => props.onOpenChapters(row.id)
      },
      t("\u67E5\u770B\u7AE0\u8282")
    ) : null, /* @__PURE__ */ React.createElement(
      Button,
      {
        size: "sm",
        variant: "ghost",
        onClick: () => props.onOpenStatus(row.id)
      },
      t("\u67E5\u770B\u72B6\u6001")
    ), ["pending", "parsing"].includes(row.status) ? /* @__PURE__ */ React.createElement(
      Button,
      {
        size: "sm",
        variant: "ghost",
        icon: row.parse_paused ? "play" : "pause",
        loading: busy?.id === row.id && busy.kind === "pause",
        onClick: () => void togglePause(row)
      },
      row.parse_paused ? t("\u7EE7\u7EED") : t("\u6682\u505C")
    ) : null, /* @__PURE__ */ React.createElement(
      Button,
      {
        size: "sm",
        variant: "ghost",
        icon: "trash",
        loading: busy?.id === row.id && busy.kind === "delete",
        onClick: () => void remove(row)
      },
      t("\u5220\u9664")
    )))))) : error ? null : /* @__PURE__ */ React.createElement(
      EmptyState,
      {
        icon: "library",
        title: t("\u6682\u65E0\u6559\u6750"),
        description: t(
          "\u4E0A\u4F20 PDF \u6216 Word\uFF0C\u89E3\u6790\u5B8C\u6210\u540E\u5373\u53EF\u6309\u7AE0\u8282\u751F\u6210\u6559\u5B66\u8BBE\u8BA1\u3002"
        ),
        action: /* @__PURE__ */ React.createElement(Button, { variant: "primary", icon: "upload", onClick: props.onUpload }, t("\u4E0A\u4F20\u7B2C\u4E00\u672C\u6559\u6750"))
      }
    )), /* @__PURE__ */ React.createElement("div", { className: "tdw-library-foot" }, /* @__PURE__ */ React.createElement(Badge, { tone: "neutral" }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13 }), t("\u89E3\u6790\u5B8C\u6210\u540E\u4E0D\u9700\u8981\u4EBA\u5DE5\u6821\u5BF9\uFF0C\u76F4\u63A5\u6309\u7AE0\u8282\u6D4F\u89C8\u3002"))));
  }

  // teaching-design-workbench/src/StatusView.tsx
  function StatusView(props) {
    const [textbook, setTextbook] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState("");
    const [retrying, setRetrying] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    async function load(silent = false) {
      if (!silent) setLoading(true);
      try {
        const next = await fetchTextbook(props.textbookId);
        setTextbook(next);
        setError("");
      } catch (caught) {
        setError(getApiErrorMessage(caught));
      } finally {
        if (!silent) setLoading(false);
      }
    }
    React.useEffect(() => {
      void load();
    }, [props.textbookId]);
    const working = !!textbook && ["pending", "parsing"].includes(textbook.status) && !textbook.parse_paused;
    React.useEffect(() => {
      if (!working) return;
      const timer = window.setInterval(() => void load(true), 2e3);
      return () => window.clearInterval(timer);
    }, [working, props.textbookId]);
    const meta = textbook ? STATUS_META[textbook.status] ?? STATUS_META.pending : STATUS_META.pending;
    const task = textbook?.latest_task ?? null;
    const result = task?.result ?? null;
    const canRetry = textbook?.status === "failed" && RETRYABLE_PARSE_ERRORS.includes(textbook.parse_error_code ?? "");
    const taskStatusLabel = task ? TASK_STATUS_LABELS[task.status] ?? task.status : "\u5C1A\u672A\u521B\u5EFA";
    const progressTone = task?.status === "failed" ? "danger" : task?.status === "succeeded" ? "success" : "info";
    async function togglePause() {
      if (!textbook) return;
      setBusy(true);
      try {
        const next = textbook.parse_paused ? await resumeTextbookParse(textbook.id) : await pauseTextbookParse(textbook.id);
        setTextbook(next);
        props.notify(next.parse_paused ? "\u5DF2\u6682\u505C\u89E3\u6790" : "\u5DF2\u7EE7\u7EED\u89E3\u6790", "success");
      } catch (caught) {
        props.notify(getApiErrorMessage(caught), "error");
      } finally {
        setBusy(false);
      }
    }
    async function retryParse() {
      if (!textbook) return;
      setRetrying(true);
      try {
        const next = await retryTextbookParse(textbook.id);
        setTextbook(next);
        props.notify("\u5DF2\u91CD\u65B0\u6392\u961F\u89E3\u6790", "success");
      } catch (caught) {
        props.notify(getApiErrorMessage(caught), "error");
      } finally {
        setRetrying(false);
      }
    }
    async function remove() {
      if (!textbook) return;
      const confirmed = window.confirm(
        "\u5220\u9664\u540E\u539F\u6587\u4EF6\u3001\u7AE0\u8282\u3001\u6559\u5B66\u8BBE\u8BA1\u548C\u5DF2\u751F\u6210\u8BB0\u5F55\u90FD\u4F1A\u79FB\u9664\uFF0C\u786E\u5B9A\u7EE7\u7EED\u5417\uFF1F"
      );
      if (!confirmed) return;
      setBusy(true);
      try {
        await deleteTextbook(textbook.id);
        props.notify("\u6559\u6750\u5DF2\u5220\u9664", "success");
        props.onBack();
      } catch (caught) {
        props.notify(getApiErrorMessage(caught), "error");
        setBusy(false);
      }
    }
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-page tdw-page--status" }, /* @__PURE__ */ React.createElement(
      SectionHeading,
      {
        eyebrow: "PARSE STATUS",
        title: textbook?.title ?? t("\u6559\u6750\u72B6\u6001"),
        description: t("\u67E5\u770B\u89E3\u6790\u8FDB\u5EA6\u3002\u89E3\u6790\u5B8C\u6210\u540E\u53EF\u4EE5\u76F4\u63A5\u8FDB\u5165\u6559\u6750\u7AE0\u8282\u3002"),
        actions: /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(Button, { icon: "back", onClick: props.onBack }, t("\u8FD4\u56DE\u6559\u6750\u5E93")), textbook ? /* @__PURE__ */ React.createElement(
          StatusPill,
          {
            status: textbook.status,
            paused: textbook.parse_paused
          }
        ) : null, /* @__PURE__ */ React.createElement(
          Button,
          {
            icon: "refresh",
            loading,
            onClick: () => void load()
          },
          t("\u5237\u65B0\u72B6\u6001")
        ))
      }
    ), error ? /* @__PURE__ */ React.createElement(
      Alert,
      {
        tone: "danger",
        title: t("\u72B6\u6001\u8BFB\u53D6\u5931\u8D25"),
        action: /* @__PURE__ */ React.createElement(Button, { size: "sm", icon: "refresh", onClick: () => void load() }, t("\u91CD\u8BD5"))
      },
      error
    ) : null, loading && !textbook ? /* @__PURE__ */ React.createElement("div", { className: "tdw-panel tdw-loading-panel" }, /* @__PURE__ */ React.createElement(Spinner, { label: t("\u6B63\u5728\u8BFB\u53D6\u6559\u6750\u2026") })) : null, textbook ? /* @__PURE__ */ React.createElement(React.Fragment, null, textbook.parse_paused && ["pending", "parsing"].includes(textbook.status) ? /* @__PURE__ */ React.createElement(Alert, { tone: "warning", title: t("\u89E3\u6790\u5DF2\u6682\u505C") }, t(
      "\u6682\u505C\u65F6\u4E0D\u4F1A\u5199\u5165\u534A\u6210\u54C1\uFF1B\u70B9\u51FB\u201C\u7EE7\u7EED\u89E3\u6790\u201D\u4F1A\u91CD\u65B0\u5F00\u59CB\u5F53\u524D\u89E3\u6790\u4EFB\u52A1\u3002"
    )) : working ? /* @__PURE__ */ React.createElement(
      Alert,
      {
        tone: "info",
        title: textbook.status === "pending" ? t("\u89E3\u6790\u4EFB\u52A1\u5DF2\u6392\u961F") : t("\u6B63\u5728\u89E3\u6790")
      },
      textbook.status === "pending" ? t("\u7CFB\u7EDF\u4F1A\u81EA\u52A8\u8BFB\u53D6\u76EE\u5F55\u548C\u6B63\u6587\uFF0C\u9875\u9762\u6BCF 2 \u79D2\u5237\u65B0\u4E00\u6B21\u3002") : t("\u6B63\u5728\u8BFB\u53D6\u76EE\u5F55\u3001\u9875\u7801\u548C\u6B63\u6587\u7247\u6BB5\uFF0C\u5B8C\u6210\u540E\u53EF\u76F4\u63A5\u8FDB\u5165\u7AE0\u8282\u3002")
    ) : null, textbook.status === "failed" ? /* @__PURE__ */ React.createElement(Alert, { tone: "danger", title: textbook.parse_error_message || t("\u89E3\u6790\u5931\u8D25") }, textbook.parse_error_code ? /* @__PURE__ */ React.createElement("span", { className: "tdw-code" }, textbook.parse_error_code) : null) : null, /* @__PURE__ */ React.createElement("div", { className: "tdw-status-layout" }, /* @__PURE__ */ React.createElement("section", { className: "tdw-panel tdw-status-main" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-panel-heading" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h2", null, t("\u6559\u6750\u6863\u6848")), /* @__PURE__ */ React.createElement("p", null, t("\u539F\u59CB\u6587\u4EF6\u548C\u6559\u6750\u5143\u6570\u636E\u5DF2\u7ECF\u4FDD\u5B58\u5230\u672C\u5730\u5DE5\u4F5C\u533A\u3002"))), /* @__PURE__ */ React.createElement("span", { className: "tdw-phase-chip" }, "ID ", textbook.id)), /* @__PURE__ */ React.createElement("dl", { className: "tdw-def-list" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-def-list__wide" }, /* @__PURE__ */ React.createElement("dt", null, t("\u6559\u6750\u540D\u79F0")), /* @__PURE__ */ React.createElement("dd", null, textbook.title)), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("\u5B66\u79D1")), /* @__PURE__ */ React.createElement("dd", null, textbook.subject)), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("\u5B66\u6BB5")), /* @__PURE__ */ React.createElement("dd", null, STAGE_LABELS[textbook.stage] ?? textbook.stage)), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("\u7248\u672C")), /* @__PURE__ */ React.createElement("dd", null, textbook.edition)), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("\u518C\u6B21")), /* @__PURE__ */ React.createElement("dd", null, textbook.volume)), /* @__PURE__ */ React.createElement("div", { className: "tdw-def-list__wide" }, /* @__PURE__ */ React.createElement("dt", null, t("\u539F\u59CB\u6587\u4EF6")), /* @__PURE__ */ React.createElement("dd", { className: "tdw-break" }, textbook.original_filename)), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("\u6587\u4EF6\u683C\u5F0F")), /* @__PURE__ */ React.createElement("dd", null, textbook.file_ext.toUpperCase(), " \xB7", " ", formatFileSize(textbook.file_size_bytes))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("\u4E0A\u4F20\u65F6\u95F4")), /* @__PURE__ */ React.createElement("dd", null, formatDate(textbook.created_at))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("\u6587\u4EF6 SHA-256")), /* @__PURE__ */ React.createElement("dd", null, /* @__PURE__ */ React.createElement("code", { className: "tdw-code" }, shortHash(textbook.file_sha256)))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("\u89E3\u6790\u5F15\u64CE")), /* @__PURE__ */ React.createElement("dd", null, textbook.parse_engine || "\u2014")), /* @__PURE__ */ React.createElement("div", { className: "tdw-def-list__wide" }, /* @__PURE__ */ React.createElement("dt", null, t("\u6388\u6743\u8BF4\u660E")), /* @__PURE__ */ React.createElement("dd", null, textbook.rights_note || t("\u672A\u586B\u5199\uFF0C\u5DF2\u52FE\u9009\u6388\u6743\u786E\u8BA4")))), /* @__PURE__ */ React.createElement("div", { className: "tdw-file-note" }, /* @__PURE__ */ React.createElement("span", null, "ORIGINAL"), /* @__PURE__ */ React.createElement("p", null, t(
      "\u539F\u6587\u4EF6\u6309\u6559\u6750\u72EC\u7ACB\u5B58\u653E\uFF1B\u89E3\u6790\u4EA7\u7269\u4EE5\u539F\u6587\u7247\u6BB5\u4FDD\u5B58\uFF0C\u5E76\u8BB0\u5F55\u9875\u7801\u3001\u5757\u5E8F\u53F7\u548C\u5750\u6807\u5B9A\u4F4D\uFF0C\u4E0D\u4F1A\u8986\u76D6\u539F\u6587\u4EF6\u3002"
    )))), /* @__PURE__ */ React.createElement("aside", { className: "tdw-status-side" }, /* @__PURE__ */ React.createElement("section", { className: `tdw-panel tdw-status-card tdw-tone-${meta.tone}` }, /* @__PURE__ */ React.createElement("p", { className: "tdw-eyebrow" }, "CURRENT STATUS"), /* @__PURE__ */ React.createElement("div", { className: "tdw-status-card__row" }, /* @__PURE__ */ React.createElement("strong", null, meta.label), /* @__PURE__ */ React.createElement(
      StatusPill,
      {
        status: textbook.status,
        paused: textbook.parse_paused
      }
    )), /* @__PURE__ */ React.createElement("p", { className: "tdw-status-card__hint" }, meta.hint), task ? /* @__PURE__ */ React.createElement("div", { className: "tdw-task-box" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-task-box__head" }, /* @__PURE__ */ React.createElement("span", null, t("\u89E3\u6790\u4EFB\u52A1 #{id}", { id: task.id })), /* @__PURE__ */ React.createElement("span", null, taskStatusLabel)), /* @__PURE__ */ React.createElement(ProgressBar, { value: task.progress, tone: progressTone }), /* @__PURE__ */ React.createElement("div", { className: "tdw-task-box__meta" }, t("\u521B\u5EFA\u4E8E {time}", { time: formatDate(task.created_at) }))) : null, result ? /* @__PURE__ */ React.createElement("div", { className: "tdw-parse-result" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, result.page_count ?? "\u2014"), /* @__PURE__ */ React.createElement("span", null, result.page_count === null ? t("\u65E0\u56FA\u5B9A\u9875\u7801") : t("\u9875"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, result.chapter_count), /* @__PURE__ */ React.createElement("span", null, t("\u7AE0\u8282"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, result.fragment_count), /* @__PURE__ */ React.createElement("span", null, t("\u7247\u6BB5")))) : null, result?.warnings?.length ? /* @__PURE__ */ React.createElement("div", { className: "tdw-warning-list" }, result.warnings.map((warning) => /* @__PURE__ */ React.createElement("p", { key: warning }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 14 }), warning))) : null, /* @__PURE__ */ React.createElement("div", { className: "tdw-status-card__actions" }, ["pending", "parsing"].includes(textbook.status) ? /* @__PURE__ */ React.createElement(
      Button,
      {
        variant: textbook.parse_paused ? "primary" : "warning",
        loading: busy,
        icon: textbook.parse_paused ? "play" : "pause",
        onClick: () => void togglePause()
      },
      textbook.parse_paused ? t("\u7EE7\u7EED\u89E3\u6790") : t("\u6682\u505C\u89E3\u6790")
    ) : null, canRetry ? /* @__PURE__ */ React.createElement(
      Button,
      {
        variant: "primary",
        loading: retrying,
        icon: "refresh",
        onClick: () => void retryParse()
      },
      t("\u91CD\u65B0\u89E3\u6790")
    ) : null, ["pending_review", "completed"].includes(textbook.status) ? /* @__PURE__ */ React.createElement(
      Button,
      {
        variant: "primary",
        icon: "book",
        onClick: () => props.onOpenChapters(textbook.id)
      },
      t("\u67E5\u770B\u7AE0\u8282")
    ) : null, /* @__PURE__ */ React.createElement(
      Button,
      {
        variant: "danger",
        icon: "trash",
        loading: busy,
        onClick: () => void remove()
      },
      t("\u5220\u9664\u6559\u6750")
    ))), /* @__PURE__ */ React.createElement("section", { className: "tdw-panel tdw-next-card" }, /* @__PURE__ */ React.createElement("h3", null, t("\u63A5\u4E0B\u6765")), /* @__PURE__ */ React.createElement("ol", { className: "tdw-next-list" }, /* @__PURE__ */ React.createElement("li", { className: "is-done" }, /* @__PURE__ */ React.createElement("span", { className: "tdw-next-dot" }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, t("\u4E0A\u4F20\u5E76\u4FDD\u5B58\u539F\u6587\u4EF6")), /* @__PURE__ */ React.createElement("p", null, t("\u5DF2\u5B8C\u6210")))), /* @__PURE__ */ React.createElement("li", { className: working ? "is-active" : "" }, /* @__PURE__ */ React.createElement("span", { className: "tdw-next-dot" }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, t("\u89E3\u6790\u6559\u6750\u76EE\u5F55\u4E0E\u6B63\u6587")), /* @__PURE__ */ React.createElement("p", null, t("PDF \u652F\u6301\u4E66\u7B7E\u548C OCR\uFF0CWord \u652F\u6301 Heading")))), /* @__PURE__ */ React.createElement("li", null, /* @__PURE__ */ React.createElement("span", { className: "tdw-next-dot" }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("strong", null, t("\u67E5\u770B\u7AE0\u8282\u5E76\u751F\u6210\u6559\u5B66\u8BBE\u8BA1")), /* @__PURE__ */ React.createElement("p", null, t("\u89E3\u6790\u5B8C\u6210\u540E\u76F4\u63A5\u8FDB\u5165\u7AE0\u8282"))))), /* @__PURE__ */ React.createElement(Button, { icon: "back", onClick: props.onBack }, t("\u8FD4\u56DE\u6559\u6750\u5E93")))))) : null, !loading && !error && !textbook ? /* @__PURE__ */ React.createElement("div", { className: "tdw-panel" }, /* @__PURE__ */ React.createElement(Alert, { tone: "warning", title: t("\u6559\u6750\u4E0D\u5B58\u5728\u6216\u5DF2\u88AB\u79FB\u9664") })) : null);
  }

  // teaching-design-workbench/src/styles.ts
  var CSS = `
.tdw-root {
  /* Match the original teacher-design web app's light blue palette. */
  --tdw-base: #f4f7fb;
  --tdw-panel: #ffffff;
  --tdw-panel-2: #f7f9fc;
  --tdw-overlay: #ffffff;
  --tdw-border: #e4e9f2;
  --tdw-border-strong: #d5dce8;
  --tdw-text: #172033;
  --tdw-muted: #667085;
  --tdw-accent: #1f5eff;
  --tdw-danger: #c4323b;
  --tdw-warn: #b76e00;
  --tdw-ok: #087a55;
  color-scheme: light;
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--tdw-base);
  color: var(--tdw-text);
  font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 13px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
.tdw-root *, .tdw-root *::before, .tdw-root *::after { box-sizing: border-box; }
.tdw-root button, .tdw-root input, .tdw-root select, .tdw-root textarea { font: inherit; }
.tdw-root :focus-visible { outline: 2px solid var(--tdw-accent); outline-offset: 1px; }
.tdw-root ::-webkit-scrollbar { width: 9px; height: 9px; }
.tdw-root ::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--tdw-border-strong) 80%, transparent); border-radius: 99px; border: 2px solid transparent; background-clip: padding-box; }
.tdw-root ::-webkit-scrollbar-track { background: transparent; }
.tdw-root h1, .tdw-root h2, .tdw-root h3, .tdw-root p { margin: 0; }
.tdw-root a { color: inherit; text-decoration: none; }

/* Header */
.tdw-header {
  flex: 0 0 58px;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 18px;
  border-bottom: 1px solid var(--tdw-border);
  background: var(--tdw-panel);
  min-width: 0;
  z-index: 5;
}
.tdw-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--tdw-text);
  cursor: pointer;
  flex: 0 0 auto;
  text-align: left;
}
.tdw-brand-mark {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  color: #fff;
  font-size: 20px;
  font-weight: 800;
  background: linear-gradient(145deg, color-mix(in srgb, var(--tdw-accent) 82%, #fff), var(--tdw-accent));
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.16), 0 6px 14px color-mix(in srgb, var(--tdw-accent) 26%, transparent);
}
.tdw-brand-copy { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.tdw-brand-copy strong { font-size: 15px; font-weight: 800; letter-spacing: .01em; white-space: nowrap; }
.tdw-brand-copy small { color: var(--tdw-muted); font-size: 11px; letter-spacing: .06em; white-space: nowrap; }
.tdw-nav { display: flex; align-items: center; gap: 3px; margin-left: 10px; }
.tdw-nav__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--tdw-muted);
  font-size: 12.5px;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  transition: background .16s ease, color .16s ease;
}
.tdw-nav__item:hover { color: var(--tdw-text); background: var(--tdw-panel-2); }
.tdw-nav__item.is-active { color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 11%, transparent); }
.tdw-header__spacer { flex: 1 1 auto; min-width: 8px; }
.tdw-connection { display: inline-flex; align-items: center; gap: 6px; color: var(--tdw-muted); font-size: 11px; white-space: nowrap; }
.tdw-connection__dot { width: 7px; height: 7px; border-radius: 50%; background: var(--tdw-muted); }
.tdw-connection--up .tdw-connection__dot { background: var(--tdw-ok); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tdw-ok) 15%, transparent); }
.tdw-connection--down .tdw-connection__dot { background: var(--tdw-danger); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tdw-danger) 15%, transparent); }
.tdw-connection--checking .tdw-connection__dot { background: var(--tdw-warn); animation: tdw-pulse 1.2s ease-in-out infinite; }
@keyframes tdw-pulse { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }

/* Frame */
.tdw-main {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  background:
    radial-gradient(circle at 8% -4%, rgba(31, 94, 255, .12), transparent 34%),
    radial-gradient(circle at 96% 12%, rgba(255, 182, 72, .11), transparent 26%),
    var(--tdw-base);
  background-attachment: fixed;
}
.tdw-connection-banner { width: 100%; max-width: 1360px; margin: 0 auto; padding: 14px 30px 0; }
.tdw-page { width: 100%; max-width: 1320px; margin: 0 auto; padding: 26px 30px 52px; }
.tdw-page--chapters { max-width: 1580px; }
.tdw-pagehead { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; flex-wrap: wrap; margin-bottom: 20px; }
.tdw-pagehead__copy { min-width: 240px; flex: 1 1 320px; }
.tdw-eyebrow { margin: 0 0 7px !important; color: var(--tdw-accent); font-size: 10.5px; font-weight: 800; letter-spacing: .16em; }
.tdw-pagehead h1 { font-size: clamp(26px, 3vw, 36px); line-height: 1.16; font-weight: 800; letter-spacing: -.035em; }
.tdw-pagehead__lead { margin-top: 9px !important; max-width: 780px; color: var(--tdw-muted); font-size: 13px; line-height: 1.75; }
.tdw-pagehead__actions { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.tdw-muted { color: var(--tdw-muted); font-size: 12px; }

/* Buttons */
.tdw-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 13px;
  border: 1px solid transparent;
  border-radius: 9px;
  font-size: 12.5px;
  font-weight: 650;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background .16s ease, border-color .16s ease, color .16s ease, opacity .16s ease;
}
.tdw-btn:hover { text-decoration: none; }
.tdw-btn:disabled, .tdw-btn.is-loading { opacity: .55; cursor: not-allowed; }
.tdw-btn--sm { height: 28px; padding: 0 10px; gap: 5px; font-size: 11.5px; border-radius: 8px; }
.tdw-btn--lg { height: 40px; padding: 0 18px; gap: 7px; font-size: 13.5px; border-radius: 10px; }
.tdw-btn--primary { color: #fff; background: var(--tdw-accent); border-color: var(--tdw-accent); box-shadow: 0 4px 10px color-mix(in srgb, var(--tdw-accent) 22%, transparent); }
.tdw-btn--primary:hover:not(:disabled) { background: color-mix(in srgb, var(--tdw-accent) 86%, #000); border-color: color-mix(in srgb, var(--tdw-accent) 86%, #000); }
.tdw-btn--success { color: #fff; background: #67c23a; border-color: #67c23a; }
.tdw-btn--success:hover:not(:disabled) { background: #5cae35; border-color: #5cae35; }
.tdw-btn--secondary { color: var(--tdw-text); background: var(--tdw-panel); border-color: var(--tdw-border-strong); }
.tdw-btn--secondary:hover:not(:disabled) { background: var(--tdw-panel-2); }
.tdw-btn--ghost { color: var(--tdw-muted); background: transparent; border-color: transparent; }
.tdw-btn--ghost:hover:not(:disabled) { color: var(--tdw-text); background: var(--tdw-panel-2); }
.tdw-btn--soft { color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 11%, transparent); border-color: color-mix(in srgb, var(--tdw-accent) 20%, transparent); }
.tdw-btn--soft:hover:not(:disabled) { background: color-mix(in srgb, var(--tdw-accent) 17%, transparent); }
.tdw-btn--danger { color: var(--tdw-danger); background: color-mix(in srgb, var(--tdw-danger) 8%, transparent); border-color: color-mix(in srgb, var(--tdw-danger) 25%, var(--tdw-border)); }
.tdw-btn--danger:hover:not(:disabled) { background: color-mix(in srgb, var(--tdw-danger) 14%, transparent); }
.tdw-btn--warning { color: var(--tdw-warn); background: color-mix(in srgb, var(--tdw-warn) 10%, transparent); border-color: color-mix(in srgb, var(--tdw-warn) 26%, var(--tdw-border)); }
.tdw-btn--warning:hover:not(:disabled) { background: color-mix(in srgb, var(--tdw-warn) 16%, transparent); }
.tdw-btn__label { display: inline-block; }

/* Badges */
.tdw-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 20px;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--tdw-muted);
  background: var(--tdw-panel-2);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
}
.tdw-badge__dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.tdw-badge--info { color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 11%, transparent); }
.tdw-badge--success { color: var(--tdw-ok); background: color-mix(in srgb, var(--tdw-ok) 11%, transparent); }
.tdw-badge--warning { color: var(--tdw-warn); background: color-mix(in srgb, var(--tdw-warn) 12%, transparent); }
.tdw-badge--danger { color: var(--tdw-danger); background: color-mix(in srgb, var(--tdw-danger) 11%, transparent); }

/* Alerts */
.tdw-alert {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0 0 14px;
  padding: 11px 13px;
  border: 1px solid var(--tdw-border);
  border-radius: 11px;
  background: var(--tdw-panel);
  color: var(--tdw-text);
}
.tdw-alert__icon { flex: 0 0 auto; display: inline-flex; margin-top: 1px; color: var(--tdw-accent); }
.tdw-alert__body { flex: 1 1 auto; min-width: 0; }
.tdw-alert__body > strong { display: block; font-size: 12.5px; font-weight: 700; }
.tdw-alert__text { margin-top: 2px; color: var(--tdw-muted); font-size: 12px; line-height: 1.65; }
.tdw-alert__action { flex: 0 0 auto; align-self: center; }
.tdw-alert--info { background: color-mix(in srgb, var(--tdw-accent) 5%, var(--tdw-panel)); border-color: color-mix(in srgb, var(--tdw-accent) 18%, var(--tdw-border)); }
.tdw-alert--success { background: color-mix(in srgb, var(--tdw-ok) 6%, var(--tdw-panel)); border-color: color-mix(in srgb, var(--tdw-ok) 22%, var(--tdw-border)); }
.tdw-alert--warning { background: color-mix(in srgb, var(--tdw-warn) 6%, var(--tdw-panel)); border-color: color-mix(in srgb, var(--tdw-warn) 22%, var(--tdw-border)); }
.tdw-alert--warning .tdw-alert__icon { color: var(--tdw-warn); }
.tdw-alert--danger { background: color-mix(in srgb, var(--tdw-danger) 6%, var(--tdw-panel)); border-color: color-mix(in srgb, var(--tdw-danger) 22%, var(--tdw-border)); }
.tdw-alert--danger .tdw-alert__icon { color: var(--tdw-danger); }
.tdw-alert--success .tdw-alert__icon { color: var(--tdw-ok); }

/* Panels and headings */
.tdw-panel { background: var(--tdw-panel); border: 1px solid var(--tdw-border); border-radius: 14px; box-shadow: 0 1px 2px color-mix(in srgb, var(--tdw-text) 4%, transparent); }
.tdw-panel-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 17px 19px 13px; }
.tdw-panel-heading h2 { margin: 0; font-size: 16px; font-weight: 750; letter-spacing: -.015em; }
.tdw-panel-heading p { margin: 4px 0 0; color: var(--tdw-muted); font-size: 11.5px; }
.tdw-panel-heading__meta { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; }
.tdw-phase-chip { display: inline-flex; align-items: center; height: 24px; padding: 0 8px; border-radius: 7px; color: var(--tdw-muted); background: var(--tdw-panel-2); font-size: 10px; font-weight: 700; letter-spacing: .05em; }

/* Stats */
.tdw-stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 11px; margin-bottom: 16px; }
.tdw-stat { position: relative; overflow: hidden; padding: 14px 16px 13px; border: 1px solid var(--tdw-border); border-radius: 12px; background: var(--tdw-panel); }
.tdw-stat::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--tdw-border-strong); }
.tdw-stat span { display: block; color: var(--tdw-muted); font-size: 10.5px; font-weight: 650; letter-spacing: .02em; }
.tdw-stat strong { display: block; margin-top: 4px; font-size: 27px; line-height: 1.15; font-weight: 800; letter-spacing: -.04em; }
.tdw-stat--warning::before { background: var(--tdw-warn); }
.tdw-stat--info::before { background: var(--tdw-accent); }
.tdw-stat--success::before { background: var(--tdw-ok); }
.tdw-stat--danger::before { background: var(--tdw-danger); }

/* Tables and library */
.tdw-table-panel { overflow: hidden; }
.tdw-table-wrap { overflow-x: auto; }
.tdw-table { min-width: 1040px; }
.tdw-table__head, .tdw-table__row { display: grid; grid-template-columns: minmax(240px, 2.2fr) minmax(96px, .8fr) minmax(96px, .8fr) minmax(108px, .8fr) 142px minmax(210px, 1.5fr); align-items: center; gap: 12px; padding: 0 16px; }
.tdw-table__head { min-height: 34px; border-top: 1px solid var(--tdw-border); border-bottom: 1px solid var(--tdw-border); background: var(--tdw-panel-2); color: var(--tdw-muted); font-size: 10px; font-weight: 700; letter-spacing: .06em; }
.tdw-table__row { min-height: 68px; border-bottom: 1px solid var(--tdw-border); }
.tdw-table__row:last-child { border-bottom: 0; }
.tdw-table__row:hover { background: color-mix(in srgb, var(--tdw-accent) 3%, transparent); }
.tdw-book-cell { display: flex; align-items: center; gap: 11px; min-width: 0; }
.tdw-book-cover { flex: 0 0 auto; width: 34px; height: 42px; display: grid; place-items: center; border-radius: 7px; color: #fff; font-size: 16px; font-weight: 800; background: linear-gradient(145deg, color-mix(in srgb, var(--tdw-accent) 78%, #fff), var(--tdw-accent)); box-shadow: 0 4px 9px color-mix(in srgb, var(--tdw-accent) 16%, transparent); }
.tdw-book-cell__text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.tdw-book-cell__text strong { overflow: hidden; font-size: 12.5px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.tdw-book-cell__text small { overflow: hidden; color: var(--tdw-muted); font-size: 10.5px; text-overflow: ellipsis; white-space: nowrap; }
.tdw-stacked-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.tdw-stacked-cell span { overflow: hidden; font-size: 12px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.tdw-stacked-cell small { color: var(--tdw-muted); font-size: 10.5px; }
.tdw-table__status { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.tdw-table__status small { color: var(--tdw-muted); font-size: 10px; }
.tdw-row-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 2px; }
.tdw-library-foot { display: flex; justify-content: flex-end; margin-top: 14px; }
.tdw-library-foot .tdw-badge { color: var(--tdw-muted); background: transparent; font-weight: 500; }

/* Loading, empty, fields */
.tdw-loading { display: flex; align-items: center; justify-content: center; gap: 9px; padding: 44px 20px; color: var(--tdw-muted); font-size: 12px; }
.tdw-loading-panel { padding: 0; }
.tdw-spinner { width: 18px; height: 18px; flex: 0 0 auto; display: inline-block; border-radius: 50%; border: 2px solid color-mix(in srgb, currentColor 22%, transparent); border-top-color: currentColor; animation: tdw-spin .75s linear infinite; }
.tdw-spinner--tiny { width: 12px; height: 12px; border-width: 1.5px; }
@keyframes tdw-spin { to { transform: rotate(360deg); } }
.tdw-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 44px 22px; text-align: center; }
.tdw-empty__icon { width: 58px; height: 58px; display: grid; place-items: center; margin-bottom: 13px; border-radius: 17px; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 9%, transparent); }
.tdw-empty strong { font-size: 15px; font-weight: 750; }
.tdw-empty p { max-width: 480px; margin-top: 7px !important; color: var(--tdw-muted); font-size: 12px; line-height: 1.75; }
.tdw-empty__action { margin-top: 16px; }
.tdw-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.tdw-field__label { color: var(--tdw-text); font-size: 11.5px; font-weight: 650; }
.tdw-field__label em { margin-left: 2px; color: var(--tdw-danger); font-style: normal; }
.tdw-field__hint { color: var(--tdw-muted); font-size: 10.5px; line-height: 1.5; }
.tdw-field__error, .tdw-form-error { color: var(--tdw-danger); font-size: 11px; line-height: 1.5; }
.tdw-form-error { margin-top: 6px !important; }
.tdw-input { width: 100%; height: 36px; padding: 0 10px; border: 1px solid var(--tdw-border-strong); border-radius: 8px; background: var(--tdw-base); color: var(--tdw-text); font-size: 12.5px; outline: none; transition: border-color .15s ease, box-shadow .15s ease; }
.tdw-input:hover { border-color: color-mix(in srgb, var(--tdw-accent) 32%, var(--tdw-border-strong)); }
.tdw-input:focus { border-color: var(--tdw-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tdw-accent) 12%, transparent); }
.tdw-input::placeholder { color: color-mix(in srgb, var(--tdw-muted) 78%, transparent); }
select.tdw-input { cursor: pointer; }
.tdw-check { display: flex; align-items: flex-start; gap: 8px; margin-top: 17px; color: var(--tdw-text); font-size: 12px; line-height: 1.6; cursor: pointer; }
.tdw-check input { margin: 2px 0 0; width: 15px; height: 15px; accent-color: var(--tdw-accent); }
.tdw-check span { min-width: 0; }
.tdw-form-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--tdw-border); }
.tdw-code { padding: 2px 6px; border-radius: 5px; background: var(--tdw-panel-2); color: var(--tdw-muted); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 10.5px; }

/* Upload */
.tdw-upload-layout { display: grid; grid-template-columns: minmax(0, 1fr) 310px; gap: 16px; align-items: start; }
.tdw-upload-main { padding: 18px 20px 20px; }
.tdw-dropzone { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 158px; padding: 20px; border: 1.5px dashed var(--tdw-border-strong); border-radius: 13px; background: color-mix(in srgb, var(--tdw-panel-2) 50%, transparent); text-align: center; cursor: pointer; transition: border-color .16s ease, background .16s ease; }
.tdw-dropzone:hover, .tdw-dropzone.is-dragging { border-color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 5%, transparent); }
.tdw-dropzone.has-file { border-style: solid; border-color: color-mix(in srgb, var(--tdw-accent) 34%, var(--tdw-border)); background: color-mix(in srgb, var(--tdw-accent) 5%, transparent); }
.tdw-dropzone.has-error { border-color: var(--tdw-danger); }
.tdw-dropzone__mark { width: 48px; height: 48px; display: grid; place-items: center; margin-bottom: 9px; border-radius: 14px; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); }
.tdw-dropzone strong { max-width: 100%; overflow: hidden; font-size: 13px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.tdw-dropzone small { margin-top: 4px; color: var(--tdw-muted); font-size: 11px; }
.tdw-dropzone__action { margin-top: 10px; color: var(--tdw-accent); font-size: 11.5px; font-weight: 700; }
.tdw-file-input { display: none; }
.tdw-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 18px; }
.tdw-span-2 { grid-column: span 2; }
.tdw-upload-aside { display: flex; flex-direction: column; gap: 14px; }
.tdw-side-card { padding: 18px; }
.tdw-side-card__icon { width: 38px; height: 38px; display: grid; place-items: center; margin-bottom: 12px; border-radius: 11px; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); }
.tdw-side-card h3 { margin: 0 0 10px; font-size: 14px; font-weight: 750; }
.tdw-side-card p { color: var(--tdw-muted); font-size: 11.5px; line-height: 1.75; }
.tdw-side-card--quiet { background: color-mix(in srgb, var(--tdw-panel-2) 52%, var(--tdw-panel)); }
.tdw-check-list { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none; }
.tdw-check-list li { position: relative; padding-left: 15px; color: var(--tdw-muted); font-size: 11.5px; line-height: 1.65; }
.tdw-check-list li::before { content: ''; position: absolute; left: 1px; top: 7px; width: 5px; height: 5px; border-radius: 50%; background: var(--tdw-accent); }

/* Status */
.tdw-status-layout { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(310px, .85fr); gap: 16px; align-items: start; }
.tdw-status-main { padding-bottom: 20px; overflow: hidden; }
.tdw-status-main .tdw-panel-heading { padding-bottom: 12px; }
.tdw-def-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0 20px; border: 1px solid var(--tdw-border); border-radius: 10px; overflow: hidden; background: var(--tdw-panel-2); }
.tdw-def-list > div { min-width: 0; padding: 10px 12px; border-bottom: 1px solid var(--tdw-border); }
.tdw-def-list > div:nth-child(odd):not(.tdw-def-list__wide) { border-right: 1px solid var(--tdw-border); }
.tdw-def-list__wide { grid-column: 1 / -1; }
.tdw-def-list > div:last-child { border-bottom: 0; }
.tdw-def-list dt { color: var(--tdw-muted); font-size: 10px; font-weight: 650; letter-spacing: .03em; }
.tdw-def-list dd { margin: 3px 0 0; color: var(--tdw-text); font-size: 12px; line-height: 1.55; }
.tdw-break { overflow-wrap: anywhere; }
.tdw-file-note { display: flex; gap: 12px; align-items: flex-start; margin: 16px 20px 0; padding: 12px 14px; border: 1px solid var(--tdw-border); border-radius: 10px; background: var(--tdw-base); }
.tdw-file-note > span { flex: 0 0 auto; padding: 3px 6px; border-radius: 5px; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); font-size: 9px; font-weight: 800; letter-spacing: .08em; }
.tdw-file-note p { color: var(--tdw-muted); font-size: 11px; line-height: 1.65; }
.tdw-status-side { display: flex; flex-direction: column; gap: 14px; }
.tdw-status-card { padding: 18px; --tdw-tone: var(--tdw-accent); }
.tdw-tone-info { --tdw-tone: var(--tdw-accent); }
.tdw-tone-warning { --tdw-tone: var(--tdw-warn); }
.tdw-tone-success { --tdw-tone: var(--tdw-ok); }
.tdw-tone-danger { --tdw-tone: var(--tdw-danger); }
.tdw-status-card .tdw-eyebrow { color: var(--tdw-tone); }
.tdw-status-card__row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 4px; }
.tdw-status-card__row strong { font-size: 22px; font-weight: 800; letter-spacing: -.025em; }
.tdw-status-card__hint { margin-top: 7px !important; color: var(--tdw-muted); font-size: 11.5px; line-height: 1.65; }
.tdw-task-box { margin-top: 14px; padding: 12px; border: 1px solid var(--tdw-border); border-radius: 10px; background: var(--tdw-base); }
.tdw-task-box__head { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 8px; color: var(--tdw-muted); font-size: 10.5px; }
.tdw-task-box__meta { margin-top: 7px; color: var(--tdw-muted); font-size: 10px; }
.tdw-progress { height: 6px; overflow: hidden; border-radius: 99px; background: var(--tdw-panel-2); }
.tdw-progress span { display: block; height: 100%; border-radius: inherit; background: var(--tdw-accent); transition: width .25s ease; }
.tdw-progress--success span { background: var(--tdw-ok); }
.tdw-progress--danger span { background: var(--tdw-danger); }
.tdw-parse-result { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 14px; }
.tdw-parse-result > div { padding: 9px 7px; border: 1px solid var(--tdw-border); border-radius: 9px; background: var(--tdw-base); text-align: center; }
.tdw-parse-result strong { display: block; font-size: 18px; line-height: 1.2; }
.tdw-parse-result span { color: var(--tdw-muted); font-size: 10px; }
.tdw-warning-list { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; }
.tdw-warning-list p { display: flex; align-items: flex-start; gap: 6px; color: var(--tdw-warn); font-size: 10.5px; line-height: 1.55; }
.tdw-status-card__actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.tdw-next-card { padding: 18px; }
.tdw-next-card h3 { margin: 0 0 12px; font-size: 14px; font-weight: 750; }
.tdw-next-list { display: flex; flex-direction: column; gap: 12px; margin: 0 0 16px; padding: 0; list-style: none; }
.tdw-next-list li { display: flex; align-items: flex-start; gap: 10px; }
.tdw-next-dot { flex: 0 0 auto; width: 9px; height: 9px; margin-top: 4px; border: 2px solid var(--tdw-border-strong); border-radius: 50%; background: var(--tdw-panel); }
.tdw-next-list li.is-done .tdw-next-dot { border-color: var(--tdw-ok); background: var(--tdw-ok); }
.tdw-next-list li.is-active .tdw-next-dot { border-color: var(--tdw-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tdw-accent) 12%, transparent); }
.tdw-next-list strong { display: block; font-size: 11.5px; font-weight: 650; }
.tdw-next-list p { margin-top: 2px !important; color: var(--tdw-muted); font-size: 10.5px; line-height: 1.5; }

/* Chapters */
.tdw-chapter-layout { display: grid; grid-template-columns: 290px minmax(0, 1fr); gap: 16px; align-items: start; }
.tdw-chapter-nav { position: sticky; top: 12px; max-height: calc(100vh - 150px); display: flex; flex-direction: column; overflow: hidden; }
.tdw-chapter-nav .tdw-panel-heading { padding-bottom: 10px; }
.tdw-chapter-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 4px 8px 12px; border-top: 1px solid var(--tdw-border); }
.tdw-chapter-item { display: flex; align-items: flex-start; gap: 7px; width: 100%; padding: 7px 8px; border: 0; border-radius: 7px; background: transparent; color: var(--tdw-muted); text-align: left; cursor: pointer; transition: background .14s ease, color .14s ease; }
.tdw-chapter-item:hover { background: var(--tdw-panel-2); color: var(--tdw-text); }
.tdw-chapter-item.is-active { background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); color: var(--tdw-accent); }
.tdw-chapter-type { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; margin-top: 1px; border-radius: 5px; font-size: 9px; font-weight: 750; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); }
.tdw-chapter-type--unit { color: var(--tdw-warn); background: color-mix(in srgb, var(--tdw-warn) 11%, transparent); }
.tdw-chapter-type--section { color: var(--tdw-ok); background: color-mix(in srgb, var(--tdw-ok) 10%, transparent); }
.tdw-chapter-item__text { flex: 1 1 auto; min-width: 0; font-size: 11.5px; font-weight: 550; line-height: 1.45; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tdw-chapter-main { min-width: 0; overflow: hidden; }
.tdw-chapter-head { padding: 18px 22px 15px; border-bottom: 1px solid var(--tdw-border); }
.tdw-chapter-head h2 { margin: 0; font-size: 21px; font-weight: 750; letter-spacing: -.02em; line-height: 1.35; }
.tdw-chapter-meta { margin-top: 5px !important; color: var(--tdw-muted); font-size: 11px; }
.tdw-page-images { display: flex; flex-direction: column; gap: 16px; max-height: min(70vh, 820px); overflow-y: auto; padding: 18px 22px; background: color-mix(in srgb, var(--tdw-panel-2) 30%, transparent); }
.tdw-page-image { margin: 0; }
.tdw-page-image figcaption { margin-bottom: 6px; color: var(--tdw-muted); font-size: 10.5px; font-weight: 650; }
.tdw-page-image a { display: block; max-width: 960px; }
.tdw-page-image img { display: block; width: 100%; height: auto; border: 1px solid var(--tdw-border); border-radius: 8px; background: #fff; box-shadow: 0 8px 22px rgba(15, 23, 42, .08); }
.tdw-fragment-scroll { max-height: min(62vh, 740px); overflow-y: auto; padding: 10px 22px 14px; }
.tdw-fragment { padding: 12px 0; border-bottom: 1px solid var(--tdw-border); }
.tdw-fragment:last-child { border-bottom: 0; }
.tdw-fragment__meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 5px; color: var(--tdw-muted); font-size: 10px; }
.tdw-fragment p { white-space: pre-wrap; color: var(--tdw-text); font-size: 12.5px; line-height: 1.8; }
.tdw-chapter-footer { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 13px 20px; border-top: 1px solid var(--tdw-border); background: var(--tdw-panel); }
.tdw-chapter-footer__label { min-width: 0; overflow: hidden; color: var(--tdw-muted); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.tdw-plan-inline { padding: 22px 22px 30px; border-top: 1px solid var(--tdw-border); background: var(--tdw-panel); scroll-margin-top: 12px; }
.tdw-plan-inline__head { margin-bottom: 13px; }
.tdw-plan-inline__head h2 { margin: 0; font-size: 21px; font-weight: 750; letter-spacing: -.025em; }
.tdw-plan-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin: 12px 0; }
.tdw-plan-toolbar__note { color: var(--tdw-muted); font-size: 10.5px; }
.tdw-plan-toolbar__actions { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.tdw-plan-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(265px, 1fr)); gap: 13px; align-items: stretch; }
.tdw-plan-card { position: relative; display: flex; flex-direction: column; min-width: 0; padding: 17px 17px 15px; border-top: 4px solid var(--tdw-accent); overflow: visible; }
.tdw-plan-card:nth-child(2) { border-top-color: #d69a37; }
.tdw-plan-card:nth-child(3) { border-top-color: #1c9a6c; }
.tdw-plan-card.is-selected { border-color: color-mix(in srgb, var(--tdw-accent) 45%, var(--tdw-border)); box-shadow: 0 0 0 2px color-mix(in srgb, var(--tdw-accent) 30%, transparent); }
.tdw-plan-card__top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tdw-plan-card__index { color: color-mix(in srgb, var(--tdw-muted) 45%, transparent); font-size: 24px; font-weight: 800; line-height: 1; letter-spacing: -.06em; }
.tdw-plan-card__selected { display: inline-flex; align-self: flex-start; align-items: center; gap: 4px; margin-top: 9px; padding: 2px 8px; border: 0; border-radius: 999px; color: var(--tdw-ok); background: color-mix(in srgb, var(--tdw-ok) 9%, var(--tdw-panel)); font-size: 10px; font-weight: 750; }
.tdw-plan-card h2 { margin: 11px 0 0; font-size: 18px; line-height: 1.4; font-weight: 750; letter-spacing: -.02em; }
.tdw-plan-card__summary { margin: 8px 0 0 !important; color: var(--tdw-muted); font-size: 13px; line-height: 1.75; }
.tdw-plan-card__meta { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; padding: 8px 0; border-top: 1px solid var(--tdw-border); border-bottom: 1px solid var(--tdw-border); color: var(--tdw-muted); font-size: 11px; }
.tdw-plan-card__objective { flex: 1 1 auto; margin-top: 12px; }
.tdw-plan-card__objective strong { display: block; margin-bottom: 5px; color: var(--tdw-text); font-size: 12px; font-weight: 700; }
.tdw-plan-card__objective p { margin: 4px 0 0 !important; color: var(--tdw-muted); font-size: 12.5px; line-height: 1.65; }
.tdw-plan-card__actions { display: flex; gap: 7px; margin-top: 14px; }
.tdw-plan-card__actions .tdw-btn { flex: 1 1 0; min-width: 0; padding-left: 7px; padding-right: 7px; }
.tdw-plan-card__actions .tdw-btn__label { overflow: hidden; text-overflow: ellipsis; }
.tdw-plan-detail-wrap { scroll-margin-top: 12px; }
.tdw-plan-expanded { margin-top: 16px; padding: 20px 22px 24px; font-size: 14px; }
.tdw-plan-detail__meta { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; color: var(--tdw-muted); font-size: 12.5px; }
.tdw-plan-detail__spacer { flex: 1 1 auto; }
.tdw-plan-detail__summary { margin-top: 12px !important; color: var(--tdw-text); font-size: 14px; line-height: 1.8; }
.tdw-plan-expanded h3 { margin: 24px 0 12px; padding-bottom: 7px; border-bottom: 1px solid var(--tdw-border); font-size: 16px; font-weight: 750; letter-spacing: -.01em; }
.tdw-objective-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.tdw-objective-grid > div > strong { display: block; margin-bottom: 7px; color: var(--tdw-text); font-size: 13.5px; }
.tdw-objective-grid ul { display: flex; flex-direction: column; gap: 7px; margin: 0 0 14px; padding-left: 19px; }
.tdw-objective-grid li { color: var(--tdw-text); font-size: 14px; line-height: 1.75; }
.tdw-process-table { overflow-x: auto; border: 1px solid var(--tdw-border); border-radius: 10px; }
.tdw-process-row { display: grid; grid-template-columns: 92px 54px minmax(150px, 1fr) minmax(150px, 1fr) minmax(150px, 1fr); min-width: 860px; gap: 9px; padding: 10px 12px; border-bottom: 1px solid var(--tdw-border); font-size: 13px; line-height: 1.7; }
.tdw-process-row:last-child { border-bottom: 0; }
.tdw-process-row > span { color: var(--tdw-muted); }
.tdw-process-row strong { color: var(--tdw-text); font-weight: 650; }
.tdw-process-row span, .tdw-process-row strong { overflow-wrap: anywhere; }
.tdw-process-row--head { background: var(--tdw-panel-2); font-weight: 700; }
.tdw-process-row--head > span { color: var(--tdw-text); }
.tdw-video-links { display: flex; flex-direction: column; gap: 7px; }
.tdw-video-links a { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid var(--tdw-border); border-radius: 8px; color: var(--tdw-accent); font-size: 13px; font-weight: 600; background: var(--tdw-base); }
.tdw-video-links small { color: var(--tdw-muted); font-size: 11px; }
.tdw-empty-hint { color: var(--tdw-muted); font-size: 13px; }
.tdw-plan-collection { display: flex; justify-content: flex-end; margin-top: 14px; }

/* Lesson plan editor */
.tdw-plan-editor { margin-top: 16px; padding: 22px 24px 24px; }
.tdw-plan-editor__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; flex-wrap: wrap; margin-bottom: 12px; }
.tdw-plan-editor__head h2 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -.025em; }
.tdw-plan-editor__head p { max-width: 520px; margin-top: 4px !important; color: var(--tdw-muted); font-size: 12.5px; line-height: 1.75; }
.tdw-plan-editor__section { margin-top: 20px; }
.tdw-plan-editor__section h3 { margin: 0 0 12px; padding-bottom: 7px; border-bottom: 1px solid var(--tdw-border); font-size: 15px; font-weight: 750; letter-spacing: -.01em; }
.tdw-plan-editor .tdw-input { font-size: 13px; }
.tdw-textarea { height: auto; min-height: 78px; padding: 8px 10px; line-height: 1.65; resize: vertical; }
.tdw-editor-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.tdw-editor-grid--three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.tdw-editor-grid--stage { grid-template-columns: minmax(0, 1.4fr) minmax(100px, .6fr); }
.tdw-editor-stages { display: flex; flex-direction: column; gap: 12px; margin-bottom: 12px; }
.tdw-editor-stage { padding: 14px; border: 1px solid var(--tdw-border); border-radius: 11px; background: var(--tdw-panel-2); }
.tdw-editor-stage__head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.tdw-editor-stage__head strong { font-size: 13px; font-weight: 750; }
.tdw-plan-editor__actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--tdw-border); }

/* Toasts */
.tdw-toasts { position: absolute; right: 18px; bottom: 18px; z-index: 30; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; pointer-events: none; }
.tdw-toast { display: flex; align-items: center; gap: 8px; max-width: 420px; padding: 9px 10px 9px 11px; border: 1px solid var(--tdw-border-strong); border-radius: 10px; color: var(--tdw-text); background: var(--tdw-overlay); font-size: 12px; line-height: 1.5; box-shadow: 0 10px 28px color-mix(in srgb, var(--tdw-text) 12%, transparent); pointer-events: auto; animation: tdw-toast-in .18s ease-out; }
.tdw-toast__icon { flex: 0 0 auto; display: inline-flex; color: var(--tdw-accent); }
.tdw-toast--success .tdw-toast__icon { color: var(--tdw-ok); }
.tdw-toast--error .tdw-toast__icon { color: var(--tdw-danger); }
.tdw-toast--warning .tdw-toast__icon { color: var(--tdw-warn); }
.tdw-toast__close { flex: 0 0 auto; width: 24px; height: 24px; margin-left: 4px; padding: 0; border: 0; border-radius: 6px; color: var(--tdw-muted); background: transparent; font-size: 18px; line-height: 1; cursor: pointer; }
.tdw-toast__close:hover { background: var(--tdw-panel-2); color: var(--tdw-text); }
@keyframes tdw-toast-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }

@media (prefers-reduced-motion: reduce) {
  .tdw-root *, .tdw-root *::before, .tdw-root *::after { animation: none !important; transition: none !important; }
}

/* Responsive */
@media (max-width: 1200px) {
  .tdw-upload-layout, .tdw-status-layout { grid-template-columns: 1fr; }
  .tdw-upload-aside { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tdw-status-side { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
}
@media (max-width: 980px) {
  .tdw-chapter-layout { grid-template-columns: 1fr; }
  .tdw-chapter-nav { position: static; max-height: 270px; }
  .tdw-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tdw-brand-copy small { display: none; }
  .tdw-editor-grid, .tdw-editor-grid--three, .tdw-editor-grid--stage { grid-template-columns: 1fr; }
  .tdw-plan-editor .tdw-span-2 { grid-column: span 1; }
}
@media (max-width: 760px) {
  .tdw-header { padding: 0 12px; gap: 8px; }
  .tdw-brand-copy { display: none; }
  .tdw-nav { margin-left: 0; }
  .tdw-connection { font-size: 10px; }
  .tdw-connection-banner, .tdw-page { padding-left: 14px; padding-right: 14px; }
  .tdw-page { padding-top: 18px; }
  .tdw-pagehead { align-items: flex-start; flex-direction: column; }
  .tdw-pagehead__actions { justify-content: flex-start; width: 100%; }
  .tdw-upload-aside, .tdw-status-side { display: flex; }
  .tdw-form-grid { grid-template-columns: 1fr; }
  .tdw-span-2 { grid-column: span 1; }
  .tdw-objective-grid { grid-template-columns: 1fr; }
  .tdw-def-list { grid-template-columns: 1fr; }
  .tdw-def-list > div:nth-child(odd):not(.tdw-def-list__wide) { border-right: 0; }
  .tdw-chapter-footer { align-items: flex-start; flex-direction: column; }
  .tdw-chapter-footer .tdw-btn { width: 100%; }
  .tdw-plan-card__actions { flex-direction: column; }
  .tdw-toasts { left: 12px; right: 12px; bottom: 12px; align-items: stretch; }
  .tdw-toast { max-width: none; }
}
`;

  // teaching-design-workbench/src/UploadView.tsx
  var MAX_FILE_SIZE = 100 * 1024 * 1024;
  function defaultForm() {
    return {
      title: "",
      subject: "",
      stage: "junior",
      edition: "",
      volume: "",
      rightsConfirmed: false,
      rightsNote: ""
    };
  }
  function validFile(file) {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".docx")) {
      return "\u53EA\u652F\u6301 PDF \u548C Word .docx \u6587\u4EF6";
    }
    if (file.size > MAX_FILE_SIZE) return "\u6587\u4EF6\u4E0D\u80FD\u8D85\u8FC7 100 MB";
    return "";
  }
  function UploadView(props) {
    const [form, setForm] = React.useState(defaultForm);
    const [file, setFile] = React.useState(null);
    const [errors, setErrors] = React.useState({});
    const [dragging, setDragging] = React.useState(false);
    const [submitting, setSubmitting] = React.useState(false);
    const [formError, setFormError] = React.useState("");
    const inputRef = React.useRef(null);
    function update(key, value) {
      setForm((current2) => ({ ...current2, [key]: value }));
      const clearable = [
        "title",
        "subject",
        "stage",
        "edition",
        "volume",
        "file",
        "rights"
      ];
      setErrors((current2) => {
        const next = { ...current2 };
        if (clearable.includes(key)) {
          next[key] = void 0;
        }
        if (key === "rightsConfirmed") next.rights = void 0;
        return next;
      });
    }
    function acceptFile(next) {
      if (!next) return;
      const message = validFile(next);
      if (message) {
        props.notify(message, "error");
        setFile(null);
        setErrors((current2) => ({ ...current2, file: message }));
        return;
      }
      setFile(next);
      setErrors((current2) => ({ ...current2, file: void 0 }));
      setForm((current2) => {
        if (current2.title.trim()) return current2;
        return {
          ...current2,
          title: next.name.replace(/\.(pdf|docx)$/i, "")
        };
      });
    }
    function chooseFile() {
      inputRef.current?.click();
    }
    async function submit() {
      const nextErrors = {};
      if (!form.title.trim()) nextErrors.title = "\u8BF7\u586B\u5199\u6559\u6750\u540D\u79F0";
      if (!form.subject.trim()) nextErrors.subject = "\u8BF7\u9009\u62E9\u6216\u586B\u5199\u5B66\u79D1";
      if (!form.stage) nextErrors.stage = "\u8BF7\u9009\u62E9\u5B66\u6BB5";
      if (!form.edition.trim()) nextErrors.edition = "\u8BF7\u9009\u62E9\u6216\u586B\u5199\u7248\u672C";
      if (!form.volume) nextErrors.volume = "\u8BF7\u9009\u62E9\u518C\u6B21";
      if (!file) nextErrors.file = "\u8BF7\u9009\u62E9\u6559\u6750\u6587\u4EF6";
      if (!form.rightsConfirmed) nextErrors.rights = "\u8BF7\u5148\u786E\u8BA4\u62E5\u6709\u8BE5\u6559\u6750\u7684\u4F7F\u7528\u6388\u6743";
      setErrors(nextErrors);
      setFormError("");
      if (Object.keys(nextErrors).length) return;
      const payload = new FormData();
      payload.append("title", form.title.trim());
      payload.append("subject", form.subject.trim());
      payload.append("stage", form.stage);
      payload.append("edition", form.edition.trim());
      payload.append("volume", form.volume);
      payload.append("rights_confirmed", "true");
      if (form.rightsNote.trim()) payload.append("rights_note", form.rightsNote.trim());
      payload.append("file", file, file.name);
      setSubmitting(true);
      try {
        const created = await uploadTextbook(payload);
        props.notify("\u5DF2\u4E0A\u4F20\uFF0C\u5F00\u59CB\u89E3\u6790", "success");
        props.onUploaded(created.id);
      } catch (caught) {
        const message = getApiErrorMessage(caught);
        setFormError(message);
        props.notify(message, "error");
      } finally {
        setSubmitting(false);
      }
    }
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-page tdw-page--upload" }, /* @__PURE__ */ React.createElement(
      SectionHeading,
      {
        eyebrow: "UPLOAD",
        title: t("\u4E0A\u4F20\u6559\u6750"),
        description: t(
          "\u9009\u62E9 PDF \u6216 Word\uFF0C\u7CFB\u7EDF\u81EA\u52A8\u89E3\u6790\u76EE\u5F55\u548C\u6B63\u6587\uFF1B\u626B\u63CF\u7248 PDF \u4F1A\u81EA\u52A8\u8C03\u7528\u672C\u5730 OCR\u3002"
        ),
        actions: /* @__PURE__ */ React.createElement(Button, { icon: "back", onClick: props.onCancel }, t("\u8FD4\u56DE\u6559\u6750\u5E93"))
      }
    ), formError ? /* @__PURE__ */ React.createElement(Alert, { tone: "danger", title: t("\u4E0A\u4F20\u5931\u8D25") }, formError) : null, /* @__PURE__ */ React.createElement("div", { className: "tdw-upload-layout" }, /* @__PURE__ */ React.createElement("section", { className: "tdw-panel tdw-upload-main" }, /* @__PURE__ */ React.createElement(
      "div",
      {
        className: `tdw-dropzone${dragging ? " is-dragging" : ""}${file ? " has-file" : ""}${errors.file ? " has-error" : ""}`,
        role: "button",
        tabIndex: 0,
        onClick: chooseFile,
        onKeyDown: (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            chooseFile();
          }
        },
        onDragEnter: (event) => {
          event.preventDefault();
          setDragging(true);
        },
        onDragOver: (event) => {
          event.preventDefault();
          setDragging(true);
        },
        onDragLeave: (event) => {
          if (event.currentTarget === event.target) setDragging(false);
        },
        onDrop: (event) => {
          event.preventDefault();
          setDragging(false);
          acceptFile(event.dataTransfer?.files?.[0] ?? null);
        }
      },
      /* @__PURE__ */ React.createElement(
        "input",
        {
          ref: inputRef,
          className: "tdw-file-input",
          type: "file",
          accept: ".pdf,.docx",
          onClick: (event) => event.stopPropagation(),
          onChange: (event) => {
            acceptFile(event.target.files?.[0] ?? null);
            event.target.value = "";
          }
        }
      ),
      /* @__PURE__ */ React.createElement("span", { className: "tdw-dropzone__mark" }, /* @__PURE__ */ React.createElement(Icon, { name: file ? "file" : "upload", size: 28 })),
      file ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, file.name), /* @__PURE__ */ React.createElement("small", null, formatFileSize(file.size), " \xB7 ", file.name.toLowerCase().endsWith(".pdf") ? "PDF" : "DOCX"), /* @__PURE__ */ React.createElement("span", { className: "tdw-dropzone__action" }, t("\u91CD\u65B0\u9009\u62E9"))) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("strong", null, t("\u62D6\u5165\u6559\u6750\u6587\u4EF6\uFF0C\u6216\u70B9\u51FB\u9009\u62E9")), /* @__PURE__ */ React.createElement("small", null, t("\u652F\u6301 PDF / DOCX\uFF0C\u5355\u4E2A\u6587\u4EF6\u4E0D\u8D85\u8FC7 100 MB")), /* @__PURE__ */ React.createElement("span", { className: "tdw-dropzone__action" }, t("\u9009\u62E9\u6587\u4EF6")))
    ), errors.file ? /* @__PURE__ */ React.createElement("p", { className: "tdw-form-error" }, errors.file) : null, /* @__PURE__ */ React.createElement("div", { className: "tdw-form-grid" }, /* @__PURE__ */ React.createElement(
      Field,
      {
        label: t("\u6559\u6750\u540D\u79F0"),
        required: true,
        error: errors.title,
        className: "tdw-span-2"
      },
      /* @__PURE__ */ React.createElement(
        "input",
        {
          className: "tdw-input",
          value: form.title,
          maxLength: 200,
          placeholder: t("\u9009\u62E9\u6587\u4EF6\u540E\u81EA\u52A8\u586B\u5199\uFF0C\u4E5F\u53EF\u4EE5\u4FEE\u6539"),
          onChange: (event) => update("title", event.target.value)
        }
      )
    ), /* @__PURE__ */ React.createElement(Field, { label: t("\u5B66\u79D1"), required: true, error: errors.subject }, /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "tdw-input",
        list: "tdw-subjects",
        value: form.subject,
        placeholder: t("\u9009\u62E9\u6216\u586B\u5199\u5B66\u79D1"),
        onChange: (event) => update("subject", event.target.value)
      }
    ), /* @__PURE__ */ React.createElement("datalist", { id: "tdw-subjects" }, SUBJECT_OPTIONS.map((item) => /* @__PURE__ */ React.createElement("option", { key: item, value: item })))), /* @__PURE__ */ React.createElement(Field, { label: t("\u5B66\u6BB5"), required: true, error: errors.stage }, /* @__PURE__ */ React.createElement(
      "select",
      {
        className: "tdw-input",
        value: form.stage,
        onChange: (event) => update("stage", event.target.value)
      },
      STAGE_OPTIONS.map((item) => /* @__PURE__ */ React.createElement("option", { key: item.value, value: item.value }, item.label))
    )), /* @__PURE__ */ React.createElement(Field, { label: t("\u7248\u672C"), required: true, error: errors.edition }, /* @__PURE__ */ React.createElement(
      "input",
      {
        className: "tdw-input",
        list: "tdw-editions",
        value: form.edition,
        placeholder: t("\u4F8B\u5982\uFF1A\u4EBA\u6559\u7248"),
        onChange: (event) => update("edition", event.target.value)
      }
    ), /* @__PURE__ */ React.createElement("datalist", { id: "tdw-editions" }, EDITION_OPTIONS.map((item) => /* @__PURE__ */ React.createElement("option", { key: item, value: item })))), /* @__PURE__ */ React.createElement(Field, { label: t("\u518C\u6B21"), required: true, error: errors.volume }, /* @__PURE__ */ React.createElement(
      "select",
      {
        className: "tdw-input",
        value: form.volume,
        onChange: (event) => update("volume", event.target.value)
      },
      /* @__PURE__ */ React.createElement("option", { value: "" }, t("\u8BF7\u9009\u62E9")),
      VOLUME_OPTIONS.map((item) => /* @__PURE__ */ React.createElement("option", { key: item, value: item }, item))
    )), /* @__PURE__ */ React.createElement(
      Field,
      {
        label: t("\u6388\u6743\u8BF4\u660E\uFF08\u9009\u586B\uFF09"),
        hint: t("\u4F8B\u5982\uFF1A\u672C\u4EBA\u8D2D\u4E70\u7684\u6B63\u7248\u6559\u6750\uFF0C\u4EC5\u7528\u4E8E\u672C\u4EBA\u6559\u5B66\u3002"),
        className: "tdw-span-2"
      },
      /* @__PURE__ */ React.createElement(
        "input",
        {
          className: "tdw-input",
          value: form.rightsNote,
          maxLength: 500,
          placeholder: t("\u53EF\u7559\u7A7A"),
          onChange: (event) => update("rightsNote", event.target.value)
        }
      )
    )), /* @__PURE__ */ React.createElement("label", { className: "tdw-check" }, /* @__PURE__ */ React.createElement(
      "input",
      {
        type: "checkbox",
        checked: form.rightsConfirmed,
        onChange: (event) => update("rightsConfirmed", event.target.checked)
      }
    ), /* @__PURE__ */ React.createElement("span", null, t("\u6211\u786E\u8BA4\u672C\u4EBA\u62E5\u6709\u8BE5\u6559\u6750\u7684\u4F7F\u7528\u6388\u6743\uFF0C\u4EC5\u7528\u4E8E\u672C\u4EBA\u6559\u5B66\u3002"))), errors.rights ? /* @__PURE__ */ React.createElement("p", { className: "tdw-form-error" }, errors.rights) : null, /* @__PURE__ */ React.createElement("div", { className: "tdw-form-actions" }, /* @__PURE__ */ React.createElement(Button, { onClick: props.onCancel, disabled: submitting }, t("\u53D6\u6D88")), /* @__PURE__ */ React.createElement(
      Button,
      {
        variant: "primary",
        size: "lg",
        icon: "upload",
        loading: submitting,
        onClick: () => void submit()
      },
      t("\u4E0A\u4F20\u5E76\u89E3\u6790")
    ))), /* @__PURE__ */ React.createElement("aside", { className: "tdw-upload-aside" }, /* @__PURE__ */ React.createElement("div", { className: "tdw-panel tdw-side-card" }, /* @__PURE__ */ React.createElement("span", { className: "tdw-side-card__icon" }, /* @__PURE__ */ React.createElement(Icon, { name: "spark", size: 20 })), /* @__PURE__ */ React.createElement("h3", null, t("\u89E3\u6790\u4F1A\u81EA\u52A8\u5B8C\u6210")), /* @__PURE__ */ React.createElement("ul", { className: "tdw-check-list" }, /* @__PURE__ */ React.createElement("li", null, t("PDF\uFF1A\u4F18\u5148\u8BFB\u53D6\u4E66\u7B7E\u76EE\u5F55\uFF0C\u65E0\u4E66\u7B7E\u65F6\u6309\u7AE0\u8282\u6807\u9898\u8BC6\u522B\u3002")), /* @__PURE__ */ React.createElement("li", null, t("\u626B\u63CF\u7248 PDF\uFF1A\u81EA\u52A8\u8C03\u7528\u672C\u5730 OCR\uFF0C\u4E0D\u9700\u8981\u4E0A\u4F20\u5230\u7B2C\u4E09\u65B9\u3002")), /* @__PURE__ */ React.createElement("li", null, t("Word\uFF1A\u8BFB\u53D6 Heading 1 / 2 / 3\uFF0C\u4FDD\u7559\u6BB5\u843D\u548C\u8868\u683C\u5B9A\u4F4D\u3002")), /* @__PURE__ */ React.createElement("li", null, t("\u89E3\u6790\u5B8C\u6210\u540E\u76F4\u63A5\u8FDB\u5165\u7AE0\u8282\u5F0F\u6D4F\u89C8\uFF0C\u4E0D\u9700\u8981\u4EBA\u5DE5\u6821\u5BF9\u3002")))), /* @__PURE__ */ React.createElement("div", { className: "tdw-panel tdw-side-card tdw-side-card--quiet" }, /* @__PURE__ */ React.createElement("h3", null, t("\u7248\u6743\u63D0\u9192")), /* @__PURE__ */ React.createElement("p", null, t("\u53EA\u5904\u7406\u672C\u4EBA\u62E5\u6709\u6216\u5DF2\u83B7\u6388\u6743\u7684\u6559\u6750\u3002\u5E73\u53F0\u4E0D\u63D0\u4F9B\u76D7\u7248\u6559\u6750\u4E0B\u8F7D\u3001\u6293\u53D6\u6216\u6279\u91CF\u91C7\u96C6\u529F\u80FD\u3002"))))));
  }

  // teaching-design-workbench/src/client.tsx
  var PANEL_ID = "teaching-design-workbench";
  function WorkbenchIcon(props) {
    const size = props.size ?? 20;
    return /* @__PURE__ */ React.createElement(
      "svg",
      {
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        fill: "none",
        "aria-hidden": "true"
      },
      /* @__PURE__ */ React.createElement(
        "path",
        {
          d: "M4 5.5A2.5 2.5 0 0 1 6.5 3H18v14H6.5A2.5 2.5 0 0 0 4 19.5V5.5Z",
          stroke: "currentColor",
          strokeWidth: "1.7",
          strokeLinejoin: "round"
        }
      ),
      /* @__PURE__ */ React.createElement(
        "path",
        {
          d: "M4 19.5A2.5 2.5 0 0 1 6.5 17H18",
          stroke: "currentColor",
          strokeWidth: "1.7",
          strokeLinecap: "round"
        }
      ),
      /* @__PURE__ */ React.createElement(
        "path",
        {
          d: "M8 7.5h6.5M8 11h4",
          stroke: "currentColor",
          strokeWidth: "1.7",
          strokeLinecap: "round"
        }
      ),
      /* @__PURE__ */ React.createElement(
        "path",
        {
          d: "m19 3 .78 2.22L22 6l-2.22.78L19 9l-.78-2.22L16 6l2.22-.78L19 3Z",
          fill: "currentColor"
        }
      )
    );
  }
  function ToastStack(props) {
    if (!props.toasts.length) return null;
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-toasts", "aria-live": "polite" }, props.toasts.map((toast) => /* @__PURE__ */ React.createElement(
      "div",
      {
        key: toast.id,
        className: `tdw-toast tdw-toast--${toast.tone}`
      },
      /* @__PURE__ */ React.createElement("span", { className: "tdw-toast__icon" }, /* @__PURE__ */ React.createElement(
        Icon,
        {
          name: toast.tone === "success" ? "check" : toast.tone === "error" || toast.tone === "warning" ? "alert" : "info",
          size: 16
        }
      )),
      /* @__PURE__ */ React.createElement("span", null, toast.message),
      /* @__PURE__ */ React.createElement(
        "button",
        {
          type: "button",
          className: "tdw-toast__close",
          "aria-label": t("\u5173\u95ED"),
          onClick: () => props.onDismiss(toast.id)
        },
        "\xD7"
      )
    )));
  }
  function WorkbenchApp() {
    const [page, setPage] = React.useState({ kind: "library" });
    const [toasts, setToasts] = React.useState([]);
    const [backend, setBackend] = React.useState("checking");
    const [libraryReload, setLibraryReload] = React.useState(0);
    const previousBackend = React.useRef("checking");
    const toastSeq = React.useRef(0);
    const timers = React.useRef([]);
    React.useEffect(() => {
      return () => {
        for (const timer of timers.current) window.clearTimeout(timer);
        timers.current = [];
      };
    }, []);
    const notify = (message, tone = "info") => {
      toastSeq.current += 1;
      const id = toastSeq.current;
      setToasts((current2) => [...current2, { id, message, tone }]);
      const timer = window.setTimeout(() => {
        setToasts((current2) => current2.filter((toast) => toast.id !== id));
        timers.current = timers.current.filter((item) => item !== timer);
      }, 4200);
      timers.current.push(timer);
    };
    async function checkBackend() {
      try {
        await apiHealth();
        setBackend("up");
      } catch {
        setBackend("down");
      }
    }
    React.useEffect(() => {
      void checkBackend();
      const timer = window.setInterval(() => void checkBackend(), 15e3);
      return () => window.clearInterval(timer);
    }, []);
    React.useEffect(() => {
      if (previousBackend.current === "down" && backend === "up") {
        setLibraryReload((value) => value + 1);
      }
      previousBackend.current = backend;
    }, [backend]);
    function goLibrary() {
      setPage({ kind: "library" });
    }
    function goUpload() {
      setPage({ kind: "upload" });
    }
    const libraryActive = page.kind === "library";
    return /* @__PURE__ */ React.createElement("div", { className: "tdw-root" }, /* @__PURE__ */ React.createElement("style", null, CSS), /* @__PURE__ */ React.createElement("header", { className: "tdw-header" }, /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: "tdw-brand",
        onClick: goLibrary,
        "aria-label": t("\u8FD4\u56DE\u6559\u6750\u5E93")
      },
      /* @__PURE__ */ React.createElement("span", { className: "tdw-brand-mark" }, "\u6559"),
      /* @__PURE__ */ React.createElement("span", { className: "tdw-brand-copy" }, /* @__PURE__ */ React.createElement("strong", null, t("\u6559\u5E08\u6559\u5B66\u8BBE\u8BA1\u5E73\u53F0")), /* @__PURE__ */ React.createElement("small", null, t("\u6559\u6750\u5DE5\u4F5C\u53F0 \xB7 \u7B2C\u4E00\u9636\u6BB5")))
    ), /* @__PURE__ */ React.createElement("nav", { className: "tdw-nav", "aria-label": t("\u4E3B\u5BFC\u822A") }, /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: `tdw-nav__item${libraryActive ? " is-active" : ""}`,
        "aria-current": libraryActive ? "page" : void 0,
        onClick: goLibrary
      },
      /* @__PURE__ */ React.createElement(Icon, { name: "library", size: 16 }),
      t("\u6559\u6750\u5E93")
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: `tdw-nav__item${page.kind === "upload" ? " is-active" : ""}`,
        "aria-current": page.kind === "upload" ? "page" : void 0,
        onClick: goUpload
      },
      /* @__PURE__ */ React.createElement(Icon, { name: "upload", size: 16 }),
      t("\u4E0A\u4F20\u6559\u6750")
    )), /* @__PURE__ */ React.createElement("div", { className: "tdw-header__spacer" }), /* @__PURE__ */ React.createElement(
      "span",
      {
        className: `tdw-connection tdw-connection--${backend}`,
        title: backend === "up" ? t("\u672C\u5730\u540E\u7AEF\u5DF2\u8FDE\u63A5") : backend === "down" ? t("\u672C\u5730\u540E\u7AEF\u672A\u8FD0\u884C") : t("\u6B63\u5728\u68C0\u67E5\u672C\u5730\u540E\u7AEF")
      },
      /* @__PURE__ */ React.createElement("span", { className: "tdw-connection__dot" }),
      backend === "up" ? t("\u672C\u5730\u5DE5\u4F5C\u533A") : backend === "down" ? t("\u540E\u7AEF\u672A\u8FDE\u63A5") : t("\u8FDE\u63A5\u4E2D\u2026")
    )), /* @__PURE__ */ React.createElement("div", { className: "tdw-main" }, backend === "down" ? /* @__PURE__ */ React.createElement("div", { className: "tdw-connection-banner" }, /* @__PURE__ */ React.createElement(
      Alert,
      {
        tone: "danger",
        title: t("\u672C\u5730\u540E\u7AEF\u672A\u8FD0\u884C"),
        action: /* @__PURE__ */ React.createElement(
          Button,
          {
            size: "sm",
            variant: "primary",
            icon: "refresh",
            onClick: () => void checkBackend()
          },
          t("\u91CD\u65B0\u8FDE\u63A5")
        )
      },
      t(
        "\u63D2\u4EF6\u4F1A\u5C1D\u8BD5\u81EA\u52A8\u542F\u52A8 teacher-design-platform/backend\uFF1B\u5982\u679C\u4ECD\u7136\u5931\u8D25\uFF0C\u8BF7\u5728\u7EC8\u7AEF\u542F\u52A8 FastAPI\uFF1Apython -m uvicorn app.main:app --host 127.0.0.1 --port 8000\u3002"
      )
    )) : null, page.kind === "library" ? /* @__PURE__ */ React.createElement(
      LibraryView,
      {
        notify,
        reloadKey: libraryReload,
        onUpload: goUpload,
        onOpenStatus: (textbookId) => setPage({ kind: "status", textbookId }),
        onOpenChapters: (textbookId) => setPage({ kind: "chapters", textbookId })
      }
    ) : null, page.kind === "upload" ? /* @__PURE__ */ React.createElement(
      UploadView,
      {
        notify,
        onCancel: goLibrary,
        onUploaded: (textbookId) => setPage({ kind: "status", textbookId })
      }
    ) : null, page.kind === "status" ? /* @__PURE__ */ React.createElement(
      StatusView,
      {
        textbookId: page.textbookId,
        notify,
        onBack: goLibrary,
        onOpenChapters: (textbookId) => setPage({ kind: "chapters", textbookId })
      }
    ) : null, page.kind === "chapters" ? /* @__PURE__ */ React.createElement(
      ChaptersView,
      {
        textbookId: page.textbookId,
        notify,
        onBack: goLibrary
      }
    ) : null), /* @__PURE__ */ React.createElement(
      ToastStack,
      {
        toasts,
        onDismiss: (id) => setToasts((current2) => current2.filter((toast) => toast.id !== id))
      }
    ));
  }
  function apply(ctx) {
    const locale = ctx.locale;
    if (locale?.register) {
      try {
        ctx.effect(
          () => locale.register(LOCALE_NS, DICTIONARIES),
          "teaching-design-workbench: dictionaries"
        );
      } catch (error) {
        console.error("[teaching-design-workbench] dictionary registration failed", error);
      }
    }
    if (locale?.bind) {
      ctx.effect(() => {
        setTranslator(locale.bind(LOCALE_NS));
        return () => setTranslator(null);
      }, "teaching-design-workbench: translator");
    }
    function Panel() {
      return /* @__PURE__ */ React.createElement(WorkbenchApp, null);
    }
    ctx.slots.inject(
      "sidebar.panellist",
      () => ctx.slots.register(
        {
          name: "sidebar.panellist",
          id: PANEL_ID,
          order: 8,
          label: () => t("\u6559\u5B66\u8BBE\u8BA1")
        },
        WorkbenchIcon
      )
    );
    ctx.slots.inject(
      "main",
      () => ctx.slots.register({ name: "main", key: PANEL_ID }, Panel)
    );
  }
  window.__ModuleLoader__.load({
    id: "@local/dsh-teaching-design-workbench",
    factory(loaderRequire) {
      setReact(loaderRequire("react"));
      const exports = {};
      Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
      exports.isPlugin = true;
      exports.inject = ["slots", "locale"];
      exports.apply = apply;
      return exports;
    }
  });
})();
