import { t as e } from "../_chunks/rolldown-runtime-CYdcPHCu.js";
var t = (/* @__PURE__ */ e(((e, t, n) => {
	(function(n, r) {
		typeof e == "object" && t !== void 0 ? r(e) : typeof define == "function" && define.amd ? define(["exports"], r) : (n = typeof globalThis < "u" ? globalThis : n || self, r(n.ko = {}));
	})(n, (function(e) {
		var t = typeof window < "u" && window.flatpickr !== void 0 ? window.flatpickr : { l10ns: {} }, n = {
			weekdays: {
				shorthand: [
					"일",
					"월",
					"화",
					"수",
					"목",
					"금",
					"토"
				],
				longhand: [
					"일요일",
					"월요일",
					"화요일",
					"수요일",
					"목요일",
					"금요일",
					"토요일"
				]
			},
			months: {
				shorthand: [
					"1월",
					"2월",
					"3월",
					"4월",
					"5월",
					"6월",
					"7월",
					"8월",
					"9월",
					"10월",
					"11월",
					"12월"
				],
				longhand: [
					"1월",
					"2월",
					"3월",
					"4월",
					"5월",
					"6월",
					"7월",
					"8월",
					"9월",
					"10월",
					"11월",
					"12월"
				]
			},
			ordinal: function() {
				return "일";
			},
			rangeSeparator: " ~ ",
			amPM: ["오전", "오후"]
		};
		t.l10ns.ko = n;
		var r = t.l10ns;
		e.Korean = n, e.default = r, Object.defineProperty(e, "__esModule", { value: !0 });
	}));
})))().Korean;
export { t as default };
