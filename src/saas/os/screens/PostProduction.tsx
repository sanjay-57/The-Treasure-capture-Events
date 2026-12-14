import { useTitle } from '../../../lib/ui'
import Events from '../../studio/Events'

const copy = {
  title: { en: 'Select', ta: 'தேர்வு' },
}

/** Select: the photo selection galleries (Shotcut tile 02). */
export default function PostProduction() {
  useTitle(copy.title)
  return <Events />
}
