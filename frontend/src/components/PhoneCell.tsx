import { FC } from 'react'
import { ApiOutput, api } from '../api'

type Lead = ApiOutput<typeof api.leads.getMany>[number]

const PROVIDER_NAMES: Record<string, string> = {
  orion: 'Orion Connect',
  nimbus: 'Nimbus Lookup',
  astra: 'Astra Dialer',
}

export const PhoneCell: FC<{ lead: Lead }> = ({ lead }) => {
  const status = lead.phoneEnrichmentStatus
  const step = lead.phoneEnrichmentStep

  if (status === 'running') {
    return <span className="text-blue-600">⏳ {step ? `Trying ${PROVIDER_NAMES[step] ?? step}…` : 'Starting…'}</span>
  }

  const detail = [lead.phoneProvider && `via ${PROVIDER_NAMES[lead.phoneProvider]}`, lead.phoneEnrichmentNote]
    .filter(Boolean)
    .join('. ')

  return (
    <div title={detail}>
      {lead.phoneNumber ? (
        lead.phoneNumber
      ) : status === 'not_found' ? (
        <span className="text-gray-500">No data found</span>
      ) : status === 'failed' ? (
        <span className="text-red-600">Failed, try again</span>
      ) : (
        '-'
      )}
      {detail && <div className="text-xs text-gray-500 max-w-56 whitespace-normal">{detail}</div>}
    </div>
  )
}
