import type { IconName } from '../../components/Icon'

/**
 * The three Shotcut tools that exist in the `paid` branch (owner's call, 15 Dec 2026):
 * no E-Album and no Invite + Map anywhere, not even as "soon".
 */
export type ToolKey = 'select' | 'poses' | 'files'

export const TOOLS: Record<ToolKey, { label: string; icon: IconName }> = {
  select: { label: 'Select', icon: 'heart' },
  poses: { label: 'Poses', icon: 'poseCheck' },
  files: { label: 'Files & Backup', icon: 'driveCheck' },
}

export const TOOL_ORDER: ToolKey[] = ['select', 'poses', 'files']
