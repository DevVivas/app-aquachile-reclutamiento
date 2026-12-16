import { REQUEST_STATUS } from '@/constants/requestStatus.js'

const STATUS_CLASSES = {
  [REQUEST_STATUS.PENDING]: 'status-pending',
  [REQUEST_STATUS.IN_PROGRESS]: 'status-progress',
  [REQUEST_STATUS.FINISHED]: 'status-finished',
  [REQUEST_STATUS.DISCARDED]: 'status-discarded',
}

export default function StatusBadge({ status }) {
  return (
    <span className={`status-badge ${STATUS_CLASSES[status] ?? ''}`}>
      {status}
    </span>
  )
}
