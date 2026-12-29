/**
 * @fileName dialogs.js
 * @description 부서 관리 팝업 모음: 도움말, 삭제 확인, 사용중지 확인, 상위부서 선택, 부서장 선택, 겸직자 추가.
 * @see 화면설계서 UOM_DEPT_MGT ⑦ ⑧ ⑨
 * @dependencies helpers.js, context.js (ctx.openModal, ctx.modal)
 * @연계API listMembers / searchUsers / dutyOptions / addConcurrent (organization-service.js)
 * @history 2026.12.25 org-tree-screen.js 에서 분리
 */
import { element } from '../../../common/dom.js'
import { todayKey } from '../../../common/date.js'
import { selectControl, wrappedFormField } from '../../../components/form/form-field.js'
import { dataGrid, renderPagination } from '../../../components/kit/screen-kit.js'
import { LABELS, field, flatten } from './helpers.js'

/**
 * @param {Object} ctx - context.js 가 만든 공유 보따리
 * @returns {Object} showHelp, openDeleteConfirm, openSuspendConfirm, chooseParent, chooseHead, addConcurrent
 */
export function createDialogs(ctx) {
  const { state, service, feedback, modal } = ctx
  const detail = () => ctx.parts.detail // 상세 폼은 나중에 만들어지므로 쓸 때마다 꺼낸다.

  const cancelButton = () => ctx.button('취소', () => modal.close())

  // ---------- ⑨ 도움말 ----------
  function showHelp() {
    ctx.openModal('도움말 · 부서 관리', element('div', { className: 'organization-help' }, [
      element('p', { text: '회사 조직을 트리로 보고 부서를 등록, 수정, 사용중지합니다. 소속원과 겸직자도 함께 확인할 수 있습니다.' }),
      element('h3', { text: '사용 방법' }),
      element('ol', {}, [
        element('li', { text: '상단 조회 조건에서 부서명·코드, 부서장, 원천, 사용 상태를 선택하고 조회합니다.' }),
        element('li', { text: '왼쪽 조직 트리에서 부서를 선택하면 오른쪽 상세와 소속원 목록을 확인합니다.' }),
        element('li', { text: '필수 항목을 입력한 뒤 저장합니다. HR연동 부서의 기준정보는 인사 원천에서 변경합니다.' }),
        element('li', { text: '형제 부서의 위로·아래로 순서를 바꾼 뒤 순서저장을 누릅니다.' }),
      ]),
      element('h3', { text: '용어 안내' }),
      element('ul', {}, [
        element('li', { text: 'HR연동: 인사DB 원천 부서로 코드, 명칭, 계층과 사용 상태를 포털에서 변경할 수 없습니다.' }),
        element('li', { text: '자체생성: 관리자가 직접 만든 부서입니다.' }),
        element('li', { text: '사용중지: 삭제 대신 과거 이력을 보존하기 위해 부서를 폐지 상태로 변경합니다.' }),
      ]),
    ]))
  }

  // ---------- ⑧ 삭제 확인 ----------
  function openDeleteConfirm() {
    const current = state.current
    if (!current || state.busy || current.sourceCode === 'HR') return
    const content = element('div', { className: 'organization-confirm' }, [
      element('p', { text: `선택한 부서 1건을 삭제합니다. ${current.deptNm} (${current.deptCode})` }),
      element('p', { className: 'organization-confirm-warning', text: '하위 부서나 소속 사용자가 있으면 삭제할 수 없습니다.' }),
      element('div', { className: 'organization-modal-actions' }, [
        cancelButton(),
        ctx.button('삭제', () => {
          modal.close()
          void ctx.actions.deleteDepartment()
        }, { className: 'button button-danger' }),
      ]),
    ])
    ctx.openModal('부서 삭제 확인', content, 'organization-confirm-modal')
  }

  // ---------- ⑧ 사용중지 확인 ----------
  function openSuspendConfirm() {
    const current = state.current
    if (!current || state.busy || current.sourceCode === 'HR' || current.useYn === 'N') return

    const own = flatten(state.allTree).find((node) => String(node.deptId) === String(current.deptId))
    const activeChildren = own ? flatten(own.children || []).filter((node) => node.useYn === 'Y') : []
    const primaryCount = Number(current.primaryCount || 0)
    const concurrentCount = Number(current.concurrentCount || 0)
    // 하위 부서나 소속 인원이 남아 있으면 사용중지를 막는다(서버에서도 다시 검증한다).
    const blocked = activeChildren.length > 0 || primaryCount > 0 || concurrentCount > 0

    const reason = field('suspend-reason', 'text', { maxlength: '200', required: '', placeholder: '조직 개편 사유를 입력해 주세요.' })
    const reasonCount = element('span', { className: 'organization-reason-count', text: '(0/200)' })
    reason.addEventListener('input', () => { reasonCount.textContent = `(${reason.value.length}/200)` }, { signal: ctx.signal })

    const message = element('p', { className: blocked ? 'organization-confirm-warning' : '' }, [
      element('span', { text: blocked ? '[차단 시] ' : '' }),
      element('strong', {
        text: blocked
          ? `하위 부서 ${activeChildren.length}개, 원소속 ${primaryCount}명, 겸직 ${concurrentCount}명이 남아 있어 사용중지할 수 없습니다.`
          : '처리를 계속하려면 사유를 입력해 주세요.',
      }),
    ])

    const confirmSuspend = () => {
      if (blocked) {
        feedback.show('하위 부서 또는 소속 인원이 남아 있어 사용중지할 수 없습니다.', true)
        return
      }
      if (!reason.value.trim()) {
        reason.focus()
        reason.setCustomValidity('사용중지 사유를 입력해 주세요.')
        return
      }
      reason.setCustomValidity('')
      modal.close()
      detail().controls.useYn.value = 'N'
      state.dirty = true
      void ctx.actions.saveDepartment()
    }

    const content = element('div', { className: 'organization-confirm' }, [
      element('p', { text: `선택한 부서 1건을 사용중지(폐지)합니다. ${current.deptNm} (${current.deptCode})` }),
      element('div', { className: 'organization-confirm-stats' }, [
        element('span', { text: `활성 하위 부서: ${activeChildren.length}개` }),
        element('span', { text: `원소속 인원: ${primaryCount}명` }),
        element('span', { text: `겸직 인원: ${concurrentCount}명` }),
      ]),
      element('div', { className: 'organization-suspend-reason' }, [wrappedFormField('처리 사유', reason), reasonCount]),
      message,
      element('div', { className: 'organization-modal-actions' }, [
        blocked
          ? ctx.button('인사발령 관리 이동', () => feedback.show('인사발령 관리 화면으로 이동할 수 있도록 메뉴 권한을 확인해 주세요.'))
          : element('span'),
        cancelButton(),
        ctx.button('사용중지', confirmSuspend, { className: 'button button-danger', attrs: blocked ? { disabled: '' } : {} }),
      ]),
    ])
    ctx.openModal('사용중지 확인', content, 'organization-confirm-modal')
  }

  // ---------- ⑦-1 상위부서 선택 ----------
  function chooseParent() {
    const parentSelect = detail().controls.parentId
    if (state.busy || parentSelect.disabled) return

    const treeBox = element('div')
    const search = field('parent-search', 'search', { 'aria-label': '상위부서 검색', placeholder: '부서명 / 코드' })
    let selectedParentId = parentSelect.value
    let selectedParentName = parentSelect.selectedOptions[0]?.textContent || '최상위 부서'
    const selection = element('span', { text: `선택: ${selectedParentName}` })

    const pick = (text, value) => {
      selectedParentId = String(value)
      selectedParentName = text
      selection.textContent = `선택: ${text}`
    }

    /** 선택 가능한 부서는 버튼, 자기 자신·하위 부서는 회색 글자로 보여 준다. */
    function branches(nodes, allowed, keyword) {
      return nodes.flatMap((node) => {
        const children = branches(node.children || [], allowed, keyword)
        const available = allowed.has(String(node.deptId))
        const text = `${node.deptNm} (${node.deptCode})`
        const matches = available && (!keyword || text.toLocaleLowerCase().includes(keyword))
        if (!matches && !children.length) return []

        const reasonText = String(node.deptId) === String(state.current?.deptId) ? '자기 자신' : '하위 부서'
        const label = available
          ? ctx.button(text, () => pick(text, node.deptId))
          : element('span', { className: 'organization-disabled-choice', text: `${text} (선택 불가: ${reasonText})` })
        const childList = children.length ? [element('ul', { className: 'organization-tree-children' }, children)] : []
        return [element('li', {}, [label, ...childList])]
      })
    }

    const render = () => {
      const allowed = new Set([...parentSelect.options].map((option) => option.value))
      const keyword = search.value.trim().toLocaleLowerCase()
      treeBox.replaceChildren(
        ctx.button('최상위 부서', () => pick('최상위 부서', '')),
        element('ul', { className: 'organization-tree organization-parent-tree' }, branches(state.allTree, allowed, keyword)),
      )
    }

    const searchForm = element('form', { className: 'organization-popup-search' }, [
      wrappedFormField('부서명 / 코드', search),
      ctx.button('검색', render),
    ])
    searchForm.addEventListener('submit', (event) => { event.preventDefault(); render() }, { signal: ctx.signal })
    search.addEventListener('input', render, { signal: ctx.signal })
    render()

    const footer = element('div', { className: 'organization-popup-footer' }, [
      selection,
      element('div', { className: 'organization-modal-actions' }, [
        cancelButton(),
        ctx.button('선택', () => {
          parentSelect.value = selectedParentId
          state.dirty = true
          modal.close()
        }, { className: 'button' }),
      ]),
    ])
    ctx.openModal('상위부서 선택', element('div', { className: 'organization-selector-modal-body' }, [
      element('div', { className: 'organization-popup-note' }, [
        searchForm,
        element('span', { className: 'organization-popup-note-text', text: '자기 자신과 하위 부서는 선택할 수 없습니다.' }),
      ]),
      treeBox,
      footer,
    ]), 'organization-parent-modal organization-selector-modal')
    search.focus()
  }

  // ---------- ⑦-2 부서장 선택 ----------
  async function chooseHead() {
    if (state.busy || state.mode !== 'edit') return
    const deptId = state.selected
    const { controls, managerName } = detail()
    const target = state.current ? `${state.current.deptNm} (${state.current.deptCode})` : ''

    const tableBox = element('div')
    const pager = element('div')
    const message = element('p', { attrs: { role: 'status' } })
    const search = field('head-search', 'search', { 'aria-label': '부서장 후보 성명 또는 사번', maxlength: '100' })
    const concurrentOnly = field('head-concurrent', 'checkbox')
    const selection = element('span', { text: '선택: 부서장을 선택해 주세요.' })
    let selectedHead = null
    let searchVersion = 0

    const form = element('form', { className: 'organization-popup-search organization-head-search' }, [
      element('span', { className: 'organization-head-target', text: `대상: ${target}` }),
      wrappedFormField('성명 / 사번', search),
      element('label', { className: 'organization-head-concurrent', attrs: { for: concurrentOnly.id } }, [concurrentOnly, element('span', { text: '겸직자 포함' })]),
      ctx.button('조회', () => void load(1)),
    ])
    form.addEventListener('submit', (event) => { event.preventDefault(); void load(1) }, { signal: ctx.signal })
    concurrentOnly.addEventListener('change', () => void load(1), { signal: ctx.signal })

    const applyHead = (userId, name) => {
      controls.managerUserId.value = userId
      managerName.textContent = name
      state.managerChanged = true
      state.dirty = true
      modal.close()
    }
    const footer = element('div', { className: 'organization-popup-footer' }, [
      selection,
      element('div', { className: 'organization-modal-actions' }, [
        ctx.button('부서장 비우기', () => applyHead('', '미지정')),
        cancelButton(),
        ctx.button('선택', () => {
          if (!selectedHead) {
            feedback.show('부서장 후보를 선택해 주세요.', true)
            return
          }
          applyHead(String(selectedHead.userId), selectedHead.name)
        }, { className: 'button' }),
      ]),
    ])

    ctx.openModal('부서장 선택', element('div', { className: 'organization-selector-modal-body' }, [form, tableBox, pager, message, footer]),
      'organization-head-modal organization-selector-modal')
    const openedVersion = state.modalVersion

    /** 재직 중이고 계정이 정상인 사람만 부서장으로 고를 수 있다. */
    const selectable = (row) => row.userId && row.accountStatus === 'ACTIVE' && ['ACTIVE', 'EXTERNAL'].includes(row.employeeStatus)

    const radioCell = (row) => {
      if (!selectable(row)) return '-'
      const radio = element('input', { attrs: { type: 'radio', name: 'dept-head', 'aria-label': `${row.name} 부서장 선택` } })
      radio.checked = selectedHead?.userId === row.userId
      radio.addEventListener('change', () => {
        selectedHead = row
        selection.textContent = `선택: ${row.name} (${row.employeeNo})`
      }, { signal: ctx.signal })
      return radio
    }

    const columns = [
      { title: '선택', render: radioCell },
      { title: '사번', render: (row) => row.employeeNo || '-' },
      { title: '로그인ID', render: (row) => row.loginId || '-' },
      { title: '성명', render: (row) => row.name || '-' },
      { title: '직급', render: (row) => row.position || '-' },
      { title: '직책', render: (row) => row.duty || '-' },
      { title: '구분', render: (row) => LABELS[row.affiliation] || row.affiliation || '-' },
      { title: '계정상태', render: (row) => `${LABELS[row.employeeStatus] || row.employeeStatus || '-'} / ${LABELS[row.accountStatus] || row.accountStatus || '-'}` },
    ]

    async function load(pageNumber) {
      const version = ++searchVersion
      tableBox.replaceChildren()
      message.textContent = '후보를 조회하고 있습니다.'
      try {
        const result = await service.listMembers(deptId, {
          page: pageNumber, size: 20, keyword: search.value.trim(), affiliation: concurrentOnly.checked ? 'ALL' : 'PRIMARY',
        })
        if (state.disposed || openedVersion !== state.modalVersion || version !== searchVersion) return
        message.textContent = '* 해당 부서 원소속 또는 유효 겸직 재직자만 표시합니다. 휴직, 퇴직, 잠금 계정은 선택할 수 없습니다.'
        tableBox.replaceChildren(dataGrid(columns, result.content, { caption: '부서장 후보 목록', emptyText: '선택 가능한 부서장 후보가 없습니다.' }))
        renderPagination(pager, { ...result, page: pageNumber, size: 20 }, (next) => void load(next), () => {}, ctx.signal, { pageSizes: [20] })
      } catch (error) {
        if (!state.disposed && openedVersion === state.modalVersion) message.textContent = error.message
      }
    }
    await load(1)
  }

  // ---------- 겸직자 추가 ----------
  async function addConcurrent() {
    if (state.busy || state.mode !== 'edit') return
    if (state.dirty) {
      feedback.show('부서 기본정보를 먼저 저장한 뒤 겸직자를 추가해 주세요.', true)
      return
    }
    const deptId = state.selected
    const search = field('concurrent-search', 'search', { maxlength: '50' })
    const from = field('concurrent-from', 'date', { required: '' })
    const to = field('concurrent-to', 'date')
    const duty = selectControl('dept-concurrent-duty', [{ value: '', label: '직책을 선택해 주세요.' }], { attrs: { required: '', 'aria-label': '겸직 직책' } })
    const results = element('div')
    const pager = element('div')
    const message = element('p', { attrs: { role: 'status' } })
    const selectedUser = element('p', { text: '추가할 계정을 선택해 주세요.' })
    from.value = todayKey()
    let userId
    let queryVersion = 0

    const form = element('form', {}, [
      wrappedFormField('성명 / 계정 검색', search),
      ctx.button('계정 조회', () => void load(1)),
      results,
      pager,
      selectedUser,
      wrappedFormField('겸직 직책', duty),
      wrappedFormField('겸직 시작일', from),
      wrappedFormField('겸직 종료일 (빈 값: 계속)', to),
      message,
      element('button', { className: 'button', text: '겸직 등록', attrs: { type: 'submit' } }),
    ])
    ctx.openModal('겸직자 추가', form)
    const openedVersion = state.modalVersion
    const isStale = () => state.disposed || openedVersion !== state.modalVersion

    // 직책 목록은 팝업이 열린 뒤 따로 받아 드롭다운에 채운다.
    void service.dutyOptions().then((options) => {
      if (isStale()) return
      duty.append(...options.map((option) => element('option', { text: option.label, attrs: { value: option.value } })))
    }).catch(() => {
      if (!isStale()) message.textContent = '직책 정보를 조회하지 못했습니다. 팝업을 닫고 다시 시도해 주세요.'
    })

    async function load(pageNumber) {
      const version = ++queryVersion
      try {
        const data = await service.searchUsers(search.value.trim(), pageNumber)
        if (isStale() || version !== queryVersion) return
        results.replaceChildren(...data.content.map((user) => ctx.button(`${user.userNm} (${user.loginId})`, () => {
          userId = user.userId
          selectedUser.textContent = `선택: ${user.userNm} (${user.loginId})`
        })))
        renderPagination(pager, { ...data, page: pageNumber, size: 20 }, (next) => void load(next), () => {}, ctx.signal, { pageSizes: [20] })
      } catch (error) {
        if (!isStale()) message.textContent = error.message
      }
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (state.busy) return
      if (!userId || (to.value && from.value > to.value)) {
        message.textContent = '대상 계정과 겸직 유효기간을 확인해 주세요.'
        return
      }
      state.busy = true
      try {
        await service.addConcurrent({ userId, deptId, dutyCode: duty.value, startDate: from.value, endDate: to.value || null, remark: '' })
        if (state.disposed) return
        state.busy = false
        modal.close()
        await ctx.actions.selectDepartment(deptId, true)
        feedback.show('겸직자가 등록되었습니다.')
      } catch (error) {
        if (!state.disposed) message.textContent = error.message
      } finally {
        state.busy = false
      }
    }, { signal: ctx.signal })
    await load(1)
  }

  return { showHelp, openDeleteConfirm, openSuspendConfirm, chooseParent, chooseHead, addConcurrent }
}
