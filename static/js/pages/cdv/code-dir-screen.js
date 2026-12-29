/**
 * @fileName code-dir-screen.js
 * @description 공통코드 그룹과 상세코드를 조회한다(읽기 전용, 사용 중 코드만 표시).
 * @see 조직 임직원 조회 > 공통코드·업무기준 (CDV_CODE_DIR)
 * @중요기능 코드그룹 검색, 상세코드 목록 조회, 코드값 복사
 * @dependencies ../../features/common-codes/common-code-service.js, ../../common/dom.js
 *               ../../components/form/button.js, ../../components/form/form-field.js
 *               ../../components/kit/screen-kit.js
 * @연계API 없음; 공통코드 운영 API 미연결 시 서비스 안내 오류를 표시
 * @history 2026.11.14 화면 신규 구현
 * @history 2026.11.18 그룹·상세 조회 응답 역전 방지 및 상세 로딩 상태 표시
 */
import { createCommonCodeService } from '../../features/common-codes/common-code-service.js'
import { element } from '../../common/dom.js'
import { actionButton } from '../../components/form/button.js'
import { formInput, wrappedFormField } from '../../components/form/form-field.js'
import { createFeedback, dataGrid, pageHeader } from '../../components/kit/screen-kit.js'

/**
 * @name mount
 * @param {Object} options - 컨테이너, 미리보기 여부, 취소 신호와 라우트
 * @returns {Function} 화면 종료 시 사용하는 정리 함수
 */
export function mount({ container, request, preview, signal, route }) {
  const service = createCommonCodeService({ request, preview, signal })
  const feedback = createFeedback()
  const state = { groups: [], selected: null }
  let disposed = false
  let groupVersion = 0
  let detailVersion = 0

  const keyword = formInput('search', { id: 'code-keyword', attrs: { maxlength: '100' } })
  const searchForm = element('form', { className: 'toolbar-group', attrs: { 'aria-label': '코드그룹 검색' } }, [
    wrappedFormField('그룹 코드·이름', keyword), element('button', { className: 'button', text: '검색', attrs: { type: 'submit' } }),
  ])
  const groupBox = element('div')
  const detailTitle = element('h2', { text: '상세코드' })
  const detailBox = element('div')

  container.append(element('div', { className: 'portal-page' }, [
    ...pageHeader(route, '업무에서 사용하는 공통코드와 기준값을 조회합니다.', preview),
    feedback.node,
    element('div', { className: 'portal-split' }, [
      element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [element('h2', { text: '코드그룹' })]), searchForm, groupBox]),
      element('section', { className: 'panel' }, [element('div', { className: 'panel-heading' }, [detailTitle]), detailBox]),
    ]),
  ]))

  /**
   * @description 선택한 코드값을 클립보드에 복사하고 처리 결과를 안내한다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function copy(value) {
    try {
      await globalThis.navigator.clipboard.writeText(value)
      if (!disposed) feedback.show(`코드값 ${value} 을(를) 복사했습니다.`)
    } catch {
      if (!disposed) feedback.show('복사하지 못했습니다. 코드값을 직접 선택해 복사해 주세요.', true)
    }
  }

  /**
   * @description 조회한 코드그룹 목록과 선택 상태를 표시한다.
   * @사용처 같은 파일의 select(), load().
   */
  function renderGroups() {
    groupBox.replaceChildren(dataGrid([
      { title: '그룹 코드', /**
         * @description 「그룹 코드」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderGroups() 내부 dataGrid()의 render 옵션.
         */
        
         render: (group) => actionButton(group.groupCode, () => void select(group), { signal, attrs: { 'aria-label': `${group.groupCode} 상세코드 보기` } }) },
      { title: '그룹명', /**
         * @description 「그룹명」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderGroups() 내부 dataGrid()의 render 옵션.
         */
        
         render: (group) => group.groupName },
      { title: '설명', /**
         * @description 「설명」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderGroups() 내부 dataGrid()의 render 옵션.
         */
        
         render: (group) => group.description || '-' },
      { title: '코드 수', /**
         * @description 「코드 수」 열의 표시값 또는 DOM 요소를 만든다.
         * @사용처 renderGroups() 내부 dataGrid()의 render 옵션.
         */
        
         render: (group) => String(group.count) },
    ], state.groups, { emptyText: '조회된 코드그룹이 없습니다.', /**
       * @description 목록의 선택 상태를 연결할 행 식별자를 반환한다.
       * @사용처 renderGroups() 내부 dataGrid()의 rowKey 옵션.
       */
      
       rowKey: (group) => group.groupCode, selectedKey: state.selected?.groupCode }))
  }

  /**
   * @description 선택한 항목을 현재 상태에 반영하고 해당 항목의 상세·목록 처리를 이어간다.
   * @사용처 같은 파일의 이벤트·목록 콜백.
   */
  async function select(group) {
    const current = ++detailVersion
    state.selected = group
    renderGroups()
    detailTitle.textContent = `상세코드 - ${group.groupName}`
    detailBox.setAttribute('aria-busy', 'true')
    detailBox.replaceChildren(element('p', { text: '상세코드를 불러오는 중입니다.', attrs: { role: 'status' } }))
    try {
      const details = (await service.listDetails(group.groupCode)).filter((item) => item.useYn === 'Y')
      if (disposed || signal?.aborted || current !== detailVersion) return
      detailBox.replaceChildren(dataGrid([
        { title: '순서', /**
           * @description 「순서」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 select() 내부 dataGrid()의 render 옵션.
           */
          
           render: (item) => String(item.sortOrder) },
        { title: '코드값', /**
           * @description 「코드값」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 select() 내부 dataGrid()의 render 옵션.
           */
          
           render: (item) => item.codeValue },
        { title: '코드명', /**
           * @description 「코드명」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 select() 내부 dataGrid()의 render 옵션.
           */
          
           render: (item) => item.codeName },
        { title: '설명', /**
           * @description 「설명」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 select() 내부 dataGrid()의 render 옵션.
           */
          
           render: (item) => item.description || '-' },
        { title: '복사', /**
           * @description 「복사」 열의 표시값 또는 DOM 요소를 만든다.
           * @사용처 select() 내부 dataGrid()의 render 옵션.
           */
          
           render: (item) => actionButton('복사', () => void copy(item.codeValue), { signal, attrs: { 'aria-label': `${item.codeValue} 복사` } }) },
      ], details, { emptyText: '사용 중인 상세코드가 없습니다.' }))
      feedback.show('')
    } catch (error) {
      if (!disposed && !signal?.aborted && current === detailVersion) {
        detailBox.replaceChildren()
        feedback.show(error.message, true)
      }
    } finally {
      if (current === detailVersion) detailBox.removeAttribute('aria-busy')
    }
  }

  /**
   * @description 현재 조회 조건으로 데이터를 읽고 목록·상세·오류 상태를 갱신한다.
   * @사용처 같은 파일의 이벤트·목록 콜백, mount().
   */
  async function load() {
    const current = ++groupVersion
    detailVersion++
    state.selected = null
    detailTitle.textContent = '상세코드'
    detailBox.removeAttribute('aria-busy')
    detailBox.replaceChildren(element('p', { className: 'muted', text: '코드그룹을 선택해 주세요.' }))
    try {
      // 조회 화면이므로 사용 중(Y) 그룹만 요청한다.
      const groups = await service.listGroups({ keyword: keyword.value, useYn: 'Y' })
      if (disposed || signal?.aborted || current !== groupVersion) return
      state.groups = groups
      feedback.show('')
    } catch (error) {
      if (disposed || signal?.aborted || current !== groupVersion) return
      state.groups = []
      feedback.show(error.message, true)
    }
    renderGroups()
  }

  searchForm.addEventListener('submit', (event) => { event.preventDefault(); void load() }, { signal })
  detailBox.append(element('p', { className: 'muted', text: '코드그룹을 선택해 주세요.' }))
  void load()
  return () => { disposed = true; groupVersion++; detailVersion++ }
}

/*
 * [코드 리뷰]
 * - 기능: 공통코드 조회(읽기 전용). 흐름: listGroups → 선택 → listDetails(사용 중만).
 * - 연계: 운영은 createCommonCodeService의 API를 사용하고 미리보기 데이터는 서비스 내부에서 분리한다.
 * [초보자 핵심 개념]
 * 1) 공통코드는 하드코딩 대신 코드표에서 읽어 변경에 대응한다.
 * 2) 클립보드 복사는 권한 거부가 있을 수 있어 실패 안내를 제공한다.
 */
