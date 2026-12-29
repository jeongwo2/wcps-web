import shared from './eslint.rules.json' with { type: 'json' }

const browserGlobals = {
  window: 'readonly',
  document: 'readonly',
  console: 'readonly',
  fetch: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  FormData: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  AbortController: 'readonly',
  Headers: 'readonly',
  Response: 'readonly',
  Blob: 'readonly',
  Intl: 'readonly',
  MutationObserver: 'readonly',
  CustomEvent: 'readonly',
  Event: 'readonly',
  Option: 'readonly',
  HTMLInputElement: 'readonly',
  TextEncoder: 'readonly',
}

const nodeGlobals = { process: 'readonly' }

export default [
  { ignores: ['.codex/**', '.github/**', 'wcps-api/**', 'database/**', 'infra/**', 'node_modules/**', 'dist/**', 'static/vendor/**', '.cache/**', 'playwright-report/**', 'test-results/**'] },
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: browserGlobals,
    },
    rules: shared.rules,
  },
  {
    files: ['static/js/**/*.js'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { regex: '^(?!\\.{1,2}/|/).+', message: '브라우저 모듈은 상대 경로와 .js 확장자를 사용하세요.' },
        { regex: '^\\.{1,2}/(?!.*\\.(?:js|mjs)$).+', message: '네이티브 모듈 import에 .js 또는 .mjs 확장자를 명시하세요.' },
      ] }],
    },
  },
  {
    files: ['static/js/pages/**/*.js'],
    ignores: ['static/js/pages/**/*.test.js', 'static/js/pages/**/*.spec.js'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'jQuery', message: 'jQuery UI는 공통 컴포넌트의 ES Module을 통해 사용하세요.' },
        { name: '$', message: '화면에서 전역 jQuery에 의존하지 마세요.' },
        { name: 'Swal', message: '알림 공통 컴포넌트를 사용하세요.' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "AssignmentExpression[left.property.name='innerHTML']", message: '데이터는 element()와 textContent로 출력하세요.' },
        { selector: "AssignmentExpression[left.property.name='outerHTML']", message: 'HTML 문자열 대신 DOM API를 사용하세요.' },
        { selector: "CallExpression[callee.property.name='insertAdjacentHTML']", message: 'HTML 문자열 대신 DOM API를 사용하세요.' },
        { selector: "CallExpression[callee.name='fetch']", message: '기존 Service와 공통 request를 사용하세요.' },
        { selector: "NewExpression[callee.name='XMLHttpRequest']", message: '기존 Service와 공통 request를 사용하세요.' },
      ],
    },
  },
  {
    files: ['*.config.js', 'tests/**/*.js', 'tests/**/*.mjs'],
    languageOptions: { globals: { ...browserGlobals, ...nodeGlobals } },
  },
  {
    files: ['firebase-messaging-sw.js'],
    languageOptions: { globals: { self: 'readonly' } },
  },
]
