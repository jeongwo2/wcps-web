import { element } from '../../common/dom.js'
import { formatNumber } from '../../common/format.js'
import { actionButton } from '../../components/form/button.js'
import { downloadBlob } from '../../components/widgets/download.js'

/** 파일 응답을 통해 제공된 이름과 기능만 사용하고 접근 권한은 다운로드 API에 맡긴다. */
export function boardAttachments(files, { service, modal, feedback, signal, archive }) {
  let previewUrl
  const releasePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    previewUrl = undefined
  }
  const run = (button, task) => async () => {
    button.disabled = true
    try {
      await task()
    } catch (error) {
      if (!signal?.aborted) feedback.show(error.message, true)
    } finally {
      button.disabled = false
    }
  }
  const control = (label, task, disabled = false) => {
    const button = actionButton(label, () => void run(button, task)(), {
      signal, className: 'button button-secondary', attrs: { disabled: disabled ? '' : undefined },
    })
    return button
  }
  const available = (file) => !['SCANNING', 'INFECTED'].includes(file.scanStatus)
  const list = files.map((file) => element('li', { className: 'portal-item' }, [
    element('span', { text: `${file.name} (${formatNumber(file.size)} 바이트)` }),
    ...(!available(file) ? [element('span', { className: 'muted', text: file.scanStatus === 'SCANNING' ? '검사 중' : '다운로드 차단' })] : []),
    element('span', { className: 'toolbar-group' }, [
      control('다운로드', async () => {
        const blob = await service.downloadAttachment(file.fileId)
        if (!signal?.aborted) downloadBlob(blob, file.name)
      }, !available(file)),
      ...(file.previewable ? [control('미리보기', async () => {
        const blob = await service.previewAttachment(file.fileId)
        if (signal?.aborted) return
        if (!['image/png', 'image/jpeg', 'application/pdf'].includes(blob.type)) throw new Error('미리볼 수 없는 파일 형식입니다.')
        releasePreview()
        previewUrl = URL.createObjectURL(blob)
        if (blob.type === 'application/pdf') {
          modal.open(file.name, element('a', { text: 'PDF 새 탭에서 열기', attrs: { href: previewUrl, target: '_blank', rel: 'noopener' } }))
        } else {
          modal.open(file.name, element('img', { className: 'community-attachment-preview', attrs: { src: previewUrl, alt: file.name } }))
        }
        modal.element.addEventListener('close', releasePreview, { once: true })
        signal?.addEventListener('abort', releasePreview, { once: true })
      }, !available(file))] : []),
    ]),
  ]))
  return element('section', { className: 'notice-board__attachments', attrs: { 'aria-label': '첨부파일' } }, [
    element('h3', { text: `첨부파일 ${files.length}개` }),
    ...(files.length ? [element('ul', { className: 'simple-list simple-list-divided' }, list)]
      : [element('p', { className: 'muted', text: '첨부파일이 없습니다.' })]),
    ...(archive && files.length ? [control('모두 받기', async () => {
      const blob = await archive()
      if (!signal?.aborted) downloadBlob(blob, '공지사항-첨부파일.zip')
    }, files.some((file) => !available(file)))] : []),
  ])
}
