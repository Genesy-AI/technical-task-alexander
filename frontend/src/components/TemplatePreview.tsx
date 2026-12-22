import { FC, useState } from 'react'
import { fieldLabel, renderTemplate, summarizeTemplate, TemplateLead } from '../utils/messageTemplate'

type PreviewLead = TemplateLead & { id: number }

export const TemplatePreview: FC<{ template: string; leads: PreviewLead[] }> = ({ template, leads }) => {
  const [position, setPosition] = useState(0)

  if (!template.trim() || leads.length === 0) return null

  const index = Math.min(position, leads.length - 1)
  const lead = leads[index]
  const { message, missing, unknown } = renderTemplate(template.trim(), lead)
  const summary = summarizeTemplate(template, leads)
  const labels = (keys: string[]) => keys.map((key) => fieldLabel(key).toLowerCase()).join(', ')
  const arrowClass = 'px-2 rounded border border-gray-300 hover:bg-gray-100 disabled:opacity-40'

  return (
    <div className="space-y-3">
      <div className="border border-gray-200 rounded-md">
        <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b border-gray-200">
          <span className="text-sm font-medium text-gray-700">
            Preview: {lead.firstName} {lead.lastName}
          </span>
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <button
              type="button"
              aria-label="Previous lead"
              disabled={index === 0}
              onClick={() => setPosition(index - 1)}
              className={arrowClass}
            >
              ‹
            </button>
            {index + 1} of {leads.length}
            <button
              type="button"
              aria-label="Next lead"
              disabled={index === leads.length - 1}
              onClick={() => setPosition(index + 1)}
              className={arrowClass}
            >
              ›
            </button>
          </div>
        </div>
        <p className="px-3 py-2 text-sm text-gray-900 whitespace-pre-wrap break-words max-h-32 overflow-y-auto">
          {message}
        </p>
        {(missing.length > 0 || unknown.length > 0) && (
          <p className="px-3 pb-2 text-xs text-amber-700">
            This lead will be skipped
            {missing.length > 0 && `: no ${labels(missing)}`}
          </p>
        )}
      </div>

      {summary.skippedCount > 0 && (
        <div role="alert" className="bg-amber-50 border border-amber-200 rounded-md p-3 text-sm text-amber-800">
          {summary.unknown.length > 0 ? (
            <p>
              Unknown field {summary.unknown.map((key) => `{${key}}`).join(', ')}: no messages will be generated.
            </p>
          ) : (
            <>
              <p className="font-medium">
                {summary.skippedCount} of {leads.length} leads will be skipped
              </p>
              <p>
                {summary.missingCounts
                  .map(([key, count]) => `${count} without ${fieldLabel(key).toLowerCase()}`)
                  .join(', ')}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
