// AI pose pictures for the wedding and couple poses, made with Gemini's image model.
// Writes ../pose-photos/<pose id>.<png|jpg> (then run scripts/pose-photos.mjs); poses that already have a file are skipped,
// so a run that stops part-way (rate limit, daily cap) can simply be run again.
//
//   node scripts/pose-ai.mjs                 every pose below
//   node scripts/pose-ai.mjs wed-thaali ...  only these (overwrites)
//
// Needs VITE_GEMINI_API_KEY in .env.local, on a Google project with billing enabled:
// the free tier allows no image requests. Override the model with POSE_AI_MODEL.

import { fileURLToPath } from 'node:url'
import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'

const ROOT = new URL('../', import.meta.url)
const OUT = new URL('../pose-photos/', ROOT)
const MODEL = process.env.POSE_AI_MODEL ?? 'gemini-3.1-flash-image'
const KEY = (process.env.VITE_GEMINI_API_KEY ?? readFileSync(new URL('.env.local', ROOT), 'utf8').match(/^VITE_GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^"|"$/g, '')

export const STYLE =
  'Professional wedding photograph by a Tamil Nadu studio, warm natural light, soft film colours, 85mm lens, shallow depth of field, ' +
  'tasteful and modest, real proportions and natural hands, both faces kind and relaxed. Vertical 3:4 frame with the pose fully visible. ' +
  'No text, no logo, no watermark, no frame.'

const HINDU = 'Tamil Hindu wedding: the bride in a deep red Kanchipuram silk saree with gold temple jewellery, jasmine in her braid; the groom in a cream silk veshti and angavastram.'
const CHRISTIAN = 'Tamil Christian church wedding: the bride in a white saree-style gown with a long lace veil; the groom in a dark suit.'
const MUSLIM = 'Tamil Muslim nikah: the bride in a red and gold lehenga with the dupatta over her head; the groom in an ivory sherwani.'
const COUPLE = 'A young South Indian couple; she wears a silk saree or lehenga, he wears a kurta or sherwani.'
const CASUAL = 'A young South Indian couple in elegant pre-wedding outfits, she in a flowing pastel saree, he in a linen shirt.'

export const POSES = {
  // ── Wedding ──
  'wed-first-look': `${HINDU} The groom stands facing away from the bride; she walks up softly behind him and rests her hand on his shoulder, about to make him turn. Temple courtyard.`,
  'wed-forehead': `${HINDU} The groom cups the bride's face gently in both hands and kisses her forehead; her eyes are closed, her hands rest on his chest.`,
  'wed-walk': `${HINDU} The couple walk slowly side by side, fingers linked; he looks at her, she lifts the saree pleats a little with her free hand. Marigold-decked corridor.`,
  'wed-backhug': `${HINDU} The groom stands behind the bride, arms wrapped around her waist, chin near her shoulder; she rests her hands over his and leans back, smiling.`,
  'wed-royal': `${HINDU} Royal portrait: the bride sits tall on a carved wooden chair, hands folded in her lap, pallu spread over her knee; the groom stands at her side, one hand on the chair back, chin up.`,
  'wed-family': `${HINDU} Family portrait on the wedding stage: the couple in the centre, both sets of parents in silk on either side, everyone standing close with shoulders angled in.`,
  'wed-bride-shoulder': `${HINDU} The bride alone, her back to the camera, looking back over her shoulder; the long jasmine braid and the pallu falling freely.`,
  'wed-groom-solo': `${HINDU} The groom alone, adjusting his angavastram, eyes down, a half smile, gold chain on his neck. Soft window light.`,
  'wed-bride-entry': `${HINDU} The bride walks in slowly under a flower canopy of jasmine and roses held up by four cousins, eyes lowered, a shy smile.`,
  'wed-foreheads': `${HINDU} The couple face each other, foreheads touching, eyes closed, holding both hands low between them.`,
  'wed-thaali': `${HINDU} The thaali-tying moment at the mandapam: the bride sits facing the camera, head slightly bowed, palms joined; the groom stands behind her tying the thaali with elbows wide so it stays visible; an elder holds a plate of flowers close by.`,
  'wed-maalai': `${HINDU} Garland exchange: the couple face each other on the mandapam and lift thick jasmine and rose garlands high, about to place them; she rises slightly on her toes, smiling at him.`,
  'wed-agni': `${HINDU} Walking around the sacred fire (homam): the groom leads holding her little finger, the bride follows half a step behind, eyes on the fire; the ends of their garments are tied together.`,
  'wed-metti': `${HINDU} The groom kneels on one knee and slips a silver toe ring (metti) onto the bride's toe; she sits on a low wooden stool, one hand on his shoulder, looking down at him.`,
  'wed-kanyadaanam': `${HINDU} Kanyadaanam: the bride's father places her hand into the groom's open palm, her mother rests her hand on top, all eyes on the joined hands; a coconut and betel leaves on a brass plate.`,
  'wed-oonjal': `${HINDU} The oonjal ceremony: the couple sit side by side on a decorated wooden swing, fingers linked on their laps; women elders in silk gently rock the swing and circle coloured rice balls.`,
  'wed-akshathai': `${HINDU} Elders' blessing: the couple sit cross-legged on the mandapam, palms joined, heads slightly bowed; their parents stand behind and shower yellow akshathai rice over both heads.`,
  'wed-aisle': `${CHRISTIAN} The bride walks down the church aisle holding her father's arm, a white bouquet low at her waist; pews with white flowers on both sides.`,
  'wed-vows': `${CHRISTIAN} Saying the vows at the altar: the couple face each other holding both hands at waist height; he looks into her eyes; tall candles either side.`,
  'wed-ring': `${CHRISTIAN} Close-up of the ring: the groom holds the bride's hand from below and slides the wedding ring on slowly.`,
  'wed-veil': `${CHRISTIAN} The groom lifts the bride's lace veil with both hands, slowly; her chin is slightly up, eyes on him.`,
  'wed-church-steps': `${CHRISTIAN} The couple stand two steps up at the church door raising their joined hands with the bouquet, while guests throw rose petals over them.`,
  'wed-nikah': `${MUSLIM} The bride sits with the dupatta over her head, a pen resting on the nikahnama papers on a low table; her mother stands behind her with a hand on her shoulder.`,
  'wed-aarsi': `${MUSLIM} Aarsi mushaf: the couple sit close under a red dupatta held high over both heads by family, looking at each other in a hand mirror.`,
  'wed-dua': `${MUSLIM} The couple sit side by side making dua, palms raised and open, eyes lowered; her palms are covered in mehndi.`,
  'wed-mehndi': `${MUSLIM} Close portrait of the bride holding both palms open at chin height, gazing down at her intricate mehndi, bangles on her wrists.`,
  'wed-rukhsati': `${MUSLIM} Rukhsati farewell: the bride hugs her mother tight, head on her shoulder; the mother holds her close with one hand on her head. Emotional, tender.`,
  'wed-elegant': `${COUPLE} Elegant couple portrait: she stands slightly angled to him, weight on the back foot, bouquet held low at the waist; he stands tall beside her, one hand lightly at her back.`,
  'wed-chair': `${COUPLE} She stands beside a vintage chair with her elbow on the backrest holding a bouquet low; he sits on the chair, one hand on her arm, looking up at her.`,
  'wed-embrace': `${COUPLE} Romantic embrace: she hugs him with both arms around his neck, head tucked under his chin; he holds her close at the waist, eyes closed.`,
  // ── Couple: engagement and reception ──
  'eng-rings': `${COUPLE} Engagement: the couple stand close, heads tilted in, holding their ring hands up together towards the camera, big smiles.`,
  'eng-ring-on': `${COUPLE} Engagement: she slides the ring onto his finger, eyes on his hand; he holds his hand out steady and looks at her.`,
  'eng-shoulder': `${COUPLE} The couple sit close on a sofa, hands linked on his knee; she rests her head on his shoulder and looks at the camera.`,
  'eng-laugh': `${COUPLE} The couple stand close sharing a private joke and laughing for real; his hands at her waist.`,
  'eng-promise': `A young South Indian Christian couple at their engagement in church, she in a pastel saree, he in a suit, holding hands over an open ring box, heads bowed for a blessing.`,
  'rec-entry': `${COUPLE} Reception grand entry: the couple walk in hand in hand on a lit stage, free hands holding sparklers high, cold-pyro fountains behind them.`,
  'rec-twirl': `${COUPLE} At the reception he raises her hand above her head and turns her; her lehenga flares as she looks back at him mid-spin.`,
  'rec-cake': `${COUPLE} Reception cake cutting: they hold the ribboned knife together, his hand over hers, looking at each other as the knife goes into a tiered white cake.`,
  'rec-stage': `${COUPLE} Reception stage portrait against a floral backdrop: she slips her hand through his arm, shoulders angled in; he stands tall.`,
  'rec-dip': `${COUPLE} The dip: he supports her back with one arm and leans her gently backwards; she arches back with one arm around his neck. Reception lights.`,
  // ── Couple: pre-wedding and outdoor ──
  'pre-sunset': `${CASUAL} Silhouette against a golden sunset on the beach, foreheads close, holding hands low.`,
  'pre-piggyback': `${CASUAL} He carries her piggyback, hands under her knees; her arms are around his neck, cheek next to his, both laughing. Coconut grove.`,
  'pre-umbrella': `${CASUAL} Light rain: he holds a red umbrella over both of them, tilted towards her; she holds his arm and looks up at him.`,
  'pre-run': `${CASUAL} She runs ahead pulling him by the hand and looks back laughing; he follows with his arm stretched out to her. Open meadow.`,
  'pre-bench': `${CASUAL} They sit close on a park bench, his arm around her, her head on his shoulder, hands in her lap.`,
  'pre-tea': `${CASUAL} They sit on old stone steps, knees touching, sipping tea from small glasses and talking.`,
  'pre-temple': `A young Tamil couple in silk, she in a saree with a jasmine string in her hand, he in a veshti, walking slowly hand in hand between the carved stone pillars of a temple corridor.`,
  'pre-church': `${CASUAL} In the doorway of an old colonial church, her back against him, his arms around her.`,
  'pre-arches': `A young South Indian Muslim couple, she in an elegant salwar with a dupatta, he in a kurta, standing under a carved stone arch facing each other, his hand at her cheek.`,
  'out-field': `${CASUAL} Walking along the narrow bund of green paddy fields one behind the other, her hand reaching back to him.`,
  'out-tree': `${CASUAL} She leans her back on a big banyan tree trunk, hands behind her; he rests one hand on the trunk beside her and leans in.`,
  'out-lake': `${CASUAL} They sit by a calm lake, knees up, her head on his shoulder, soft evening light.`,
}

async function generate(id) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${POSES[id]} ${STYLE}` }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '3:4' } },
    }),
  })
  const json = await res.json()
  if (json.error) throw Object.assign(new Error(json.error.message.split('\n')[0]), { code: json.error.code })
  const part = json.candidates?.[0]?.content?.parts?.find(p => p.inlineData)
  if (!part) throw new Error(`no image (${json.candidates?.[0]?.finishReason ?? 'unknown'})`)
  const ext = part.inlineData.mimeType === 'image/jpeg' ? 'jpg' : 'png'
  for (const f of readdirSync(OUT)) if (f.startsWith(`${id}.`)) unlinkSync(new URL(f, OUT))
  writeFileSync(new URL(`${id}.${ext}`, OUT), Buffer.from(part.inlineData.data, 'base64'))
  return ext
}

// Run only when called directly; scripts/pose-prompts.mjs imports the prompts.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!KEY) throw new Error('VITE_GEMINI_API_KEY is not set in .env.local')
  mkdirSync(OUT, { recursive: true })
  const asked = process.argv.slice(2)
  const unknown = asked.filter(id => !POSES[id])
  if (unknown.length) throw new Error(`No prompt for: ${unknown.join(', ')}`)
  const done = new Set(readdirSync(OUT).map(f => f.replace(/\.\w+$/, '')))
  const ids = asked.length ? asked : Object.keys(POSES).filter(id => !done.has(id))

  let failed = 0
  for (const id of ids) {
    for (let attempt = 1; ; attempt++) {
      try {
        const ext = await generate(id)
        console.log(`✓ ${id}.${ext}`)
        break
      } catch (e) {
        if (e.code === 429 && attempt < 4) { await new Promise(r => setTimeout(r, 20000 * attempt)); continue }
        console.error(`✗ ${id}: ${e.message}`)
        failed++
        if (e.code === 429) { console.error('Quota reached; run again later to continue.'); process.exit(1) }
        break
      }
    }
  }
  if (failed) process.exit(1)
}
