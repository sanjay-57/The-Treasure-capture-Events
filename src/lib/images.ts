import type { CatalogueId } from './catalogue'
// Photo catalogue (Unsplash, free licence). Placeholder imagery until the studio's own work is uploaded via the Admin CMS.
// Keys prefixed m_ are contemporary (English mode); t_ are traditional Tamil (Tamil mode).
// w/h are the original pixel dimensions, used for masonry aspect ratios.

export interface Photo {
  id: string
  w: number
  h: number
  alt: string
}

export const IMG = {
  m_couple_bokeh: { id: "1722952934708-749c22eb2e58", w: 3896, h: 5843, alt: "A bride and groom posing for a picture" },
  m_couple_lights: { id: "1722952908609-4b57e23da1ee", w: 6000, h: 4000, alt: "A bride and groom posing for a picture" },
  m_couple_lights2: { id: "1722952908667-f4883b8e6df6", w: 6000, h: 4000, alt: "A bride and groom posing for a picture" },
  m_couple_swing: { id: "1741201864710-8c031ebd13bc", w: 6177, h: 4120, alt: "A newlywed couple poses for a photo" },
  m_couple_dupatta: { id: "1686294590361-77d765d76aad", w: 5175, h: 3413, alt: "a man and a woman standing next to each other" },
  m_couple_pinksky: { id: "1631621583126-ed10a80f62b1", w: 5496, h: 3669, alt: "a man and a woman in red dress standing next to each other" },
  m_couple_fort: { id: "1721655426205-53214210577d", w: 7952, h: 5304, alt: "A man and a woman standing in front of an archway" },
  m_bride_twirl: { id: "1677770753024-25f65003625b", w: 4000, h: 6000, alt: "a woman in a blue dress standing next to a man" },
  m_couple_path: { id: "1735052711950-c31c729c2a4e", w: 4000, h: 6000, alt: "A man and a woman dressed in indian attire standing on a road" },
  m_couple_garden: { id: "1735052712464-9d24b69be5f5", w: 4000, h: 6000, alt: "A bride and groom standing on a path in the woods" },
  m_couple_field: { id: "1743685102554-ef8e4eb11415", w: 4096, h: 2730, alt: "Couple shares a romantic moment nose to nose" },
  m_couple_bw: { id: "1634692843550-8ddff2a880ad", w: 5504, h: 8256, alt: "a man and a woman standing next to each other" },
  m_couple_dance: { id: "1631621583172-07809906e675", w: 5923, h: 3954, alt: "a man and a woman dancing in the street" },
  m_couple_yellow: { id: "1671531776382-f32dff368120", w: 3840, h: 5136, alt: "a man and a woman in a yellow turban" },
  m_proposal: { id: "1721655426078-954f8967d9ea", w: 7952, h: 5304, alt: "A man kneeling down next to a woman in a pink dress" },
  m_bride_rock: { id: "1631621584619-8bef2408f569", w: 5865, h: 3916, alt: "a woman in a red dress holding a red umbrella" },
  m_couple_lake: { id: "1686294589391-f8b1921c8c5a", w: 5400, h: 3600, alt: "a man and woman standing next to each other near a body of water" },
  m_couple_mist: { id: "1744891471728-5f0c9476424e", w: 2739, h: 1826, alt: "A couple embraces, with mountains in the background" },
  m_couple_lens: { id: "1686294588684-9607a670181c", w: 5400, h: 3600, alt: "a man and woman standing next to each other holding a magnifying glass" },
  m_bride_red: { id: "1677691257005-9d69ab23f485", w: 6240, h: 4160, alt: "a woman in a red bridal outfit" },
  m_bride_veil: { id: "1684868264391-a6dfb89882dd", w: 6048, h: 4024, alt: "a woman in a red outfit with a veil over her head" },
  m_bride_studio: { id: "1684868265715-03e19a3e0e00", w: 4024, h: 6048, alt: "a woman in a pink outfit with a nose ring" },
  m_bride_dark: { id: "1677691257001-8bfd91e288ff", w: 6240, h: 4160, alt: "a woman in a red and gold bridal outfit" },
  m_bride_bokeh: { id: "1722952908681-944d47e45853", w: 4000, h: 6000, alt: "A woman in a red and white wedding outfit" },
  m_bride_nath: { id: "1610173826014-d131b02d69ca", w: 6720, h: 4480, alt: "woman in red and gold sari" },
  m_bride_shadow: { id: "1665960211264-5e0a7112bacd", w: 3936, h: 2624, alt: "a person in a red dress" },
  m_bride_veil2: { id: "1673413350047-ea5c0fd58c9e", w: 8278, h: 5792, alt: "a woman wearing a red veil and gold jewelry" },
  m_hands_rings: { id: "1597157639073-69284dc0fdaf", w: 4288, h: 2848, alt: "man in white dress shirt holding gold and red crown" },
  m_couple_royal: { id: "1665960213508-48f07086d49c", w: 4000, h: 6000, alt: "a man and woman in traditional indian attire" },
  m_couple_night: { id: "1722952934661-dde241aeb591", w: 3708, h: 5562, alt: "A bride and groom posing for a picture" },
  m_hands_mehndi: { id: "1621801306185-8c0ccf9c8eb8", w: 6720, h: 4480, alt: "Two hands with intricate henna patterns holding each other against a dark background" },
  m_bride_smile: { id: "1587271315307-eaebc181c749", w: 3456, h: 5184, alt: "woman in red and gold floral hijab" },
  m_pool_venue: { id: "1583878545126-2f1ca0142714", w: 5184, h: 3456, alt: "woman in pink dress sitting on brown wooden bench near swimming pool during daytime" },
  m_couple_white: { id: "1727430256509-0f897d6f4765", w: 4672, h: 7008, alt: "A man and woman standing under a canopy of flowers" },
  m_stage: { id: "1587271407850-8d438ca9fdf2", w: 5184, h: 3456, alt: "A couple performing a wedding ritual under a floral canopy in a ballroom" },
  m_couple_forest: { id: "1735052712464-9d24b69be5f5", w: 4000, h: 6000, alt: "A bride and groom standing on a path in the woods" },
  m_bride_redlight: { id: "1665960211264-5e0a7112bacd", w: 3936, h: 2624, alt: "a person in a red dress" },
  m_couple_walk: { id: "1630526720753-aa4e71acf67d", w: 4016, h: 6016, alt: "A couple in traditional Indian wedding attire standing on a rock by a river" },
  m_rec_toast: { id: "1527529482837-4698179dc6ce", w: 6000, h: 4000, alt: "people raising wine glass in selective focus photography" },
  m_rec_dance: { id: "1714972383570-44ddc9738355", w: 6000, h: 4000, alt: "a couple of people that are on a dance floor" },
  m_rec_hall: { id: "1712314947761-a8d718bd8c32", w: 5760, h: 3840, alt: "a banquet hall with chandeliers and tables" },
  m_rec_stage: { id: "1587271407850-8d438ca9fdf2", w: 5184, h: 3456, alt: "A couple performing a wedding ritual under a floral canopy in a ballroom" },
  m_rec_party: { id: "1714972383523-7c636d2f0e9b", w: 5472, h: 3648, alt: "a group of people dancing at a party" },
  m_decor_lights: { id: "1723832348105-2e69f948135a", w: 2841, h: 4000, alt: "A large room filled with lots of tables and chairs" },
  m_decor_stage: { id: "1601482441062-b9f13131f33a", w: 7568, h: 5048, alt: "red and green chairs inside room" },
  m_decor_candle: { id: "1729237261091-bae8eba0c60c", w: 4896, h: 3264, alt: "A living room filled with lots of candles" },
  m_decor_mandap: { id: "1587271636175-90d58cdad458", w: 5184, h: 3456, alt: "A couple in traditional wedding attire sitting under a floral canopy during a ceremony" },
  m_decor_aisle: { id: "1625038032515-308ab14d10b9", w: 4500, h: 3000, alt: "white and brown wooden tables and chairs" },
  m_ring_hands: { id: "1529519195486-16945f0fb37f", w: 3840, h: 5760, alt: "couple holding hands" },
  m_ring_hold: { id: "1639078007551-b14a57d62c8d", w: 4480, h: 6720, alt: "a close up of two people holding hands" },
  m_ring_box: { id: "1559006864-38a01f201f95", w: 3456, h: 5184, alt: "silver-colored solitaire ring" },
  m_ring_hands2: { id: "1579555973297-560c43ca7562", w: 5760, h: 3840, alt: "person holding silver diamond ring" },
  m_bday_cake: { id: "1631857455684-a54a2f03665f", w: 5760, h: 3840, alt: "a table topped with lots of cakes and cupcakes" },
  m_bday_girl: { id: "1544155892-b2b6c64204fc", w: 4354, h: 6532, alt: "time-lapse photography of two women splashing glitters" },
  m_bday_kids: { id: "1608790672275-309c02d888ff", w: 5464, h: 8192, alt: "boy and girl blowing candles" },
  m_bday_candles: { id: "1600566209579-dd9691ed2ff0", w: 3613, h: 5161, alt: "lighted candles on brown wooden table" },
  m_bday_hats: { id: "1509666537727-9154b6962292", w: 3456, h: 2304, alt: "girl in left blowing purple balloon beside girl wearing pink birthday hat" },
  m_baby_wrap: { id: "1610901137736-d7cc46657b11", w: 5301, h: 3685, alt: "baby lying on blue textile" },
  m_baby_hat: { id: "1610901158532-d246c011729e", w: 3910, h: 4888, alt: "child in gray knit cap" },
  m_baby_hands: { id: "1596252732610-fce5ac542f8e", w: 2418, h: 2418, alt: "person holding babys hand" },
  m_baby_bw: { id: "1591161555818-7b9debeccc07", w: 7360, h: 4912, alt: "grayscale photo of woman hugging baby" },
  m_baby_smile: { id: "1649880210584-3365f4c4c08b", w: 3800, h: 5700, alt: "a close up of a baby smiling with its eyes closed" },
  m_baby_family: { id: "1543342384-1f1350e27861", w: 3712, h: 5568, alt: "woman holding baby beside man smiling" },
  m_cp_sunset: { id: "1607335620049-6026244a3118", w: 3712, h: 5568, alt: "man and woman standing under blue sky during daytime" },
  m_cp_laugh: { id: "1576299657860-bd5eb28ceca7", w: 3456, h: 5184, alt: "woman and man holding hands near grey wall" },
  m_cp_hug: { id: "1656017054238-f08a0e1482fe", w: 3456, h: 4173, alt: "a man holding a child" },
  m_cp_bw: { id: "1522941471521-6ee21ec5cc26", w: 5358, h: 6430, alt: "grayscale photo of man and woman posing" },
  m_cp_dark: { id: "1608145640433-937abd82a4e1", w: 3992, h: 5976, alt: "man in black crew neck shirt beside woman in black long sleeve shirt" },
  m_cam_eye: { id: "1603574670812-d24560880210", w: 2624, h: 2624, alt: "man in blue long sleeve shirt holding black nikon dslr camera" },
  m_cam_silhouette: { id: "1497316730643-415fac54a2af", w: 2400, h: 3000, alt: "silhouette photo of man holding camera" },
  m_cam_lens: { id: "1502982720700-bfff97f2ecac", w: 5472, h: 3648, alt: "black Canon DSLR camera beside camera lens" },
  m_cam_dark: { id: "1575876402495-fe202e1d3732", w: 3635, h: 4846, alt: "person holding black DSLR camera" },
  m_cam_hands: { id: "1520390138845-fd2d229dd553", w: 4240, h: 2385, alt: "person holding Canon DSLR camera" },
  m_album_linen: { id: "1644908045688-57e0114020ea", w: 6000, h: 4000, alt: "a woman holding a box with a happy new year written on it" },
  m_album_bw: { id: "1784722237779-7fd5be91c980", w: 7728, h: 5152, alt: "Open album displaying black and white wedding photos" },
  m_album_spread: { id: "1645497265341-38cabe0f4414", w: 6000, h: 4000, alt: "a collage of photos of a couple laying on the beach" },
  m_album_black: { id: "1621413412189-c1b47c66f70b", w: 5000, h: 3333, alt: "black and white labeled book" },
  m_album_open: { id: "1784722237781-88d640eee061", w: 5152, h: 7728, alt: "Hands pointing at black and white wedding photos in album" },
  m_mehndi_hands: { id: "1619734089700-842e56497353", w: 4603, h: 3069, alt: "red and white floral pants" },
  m_mehndi_red: { id: "1613665667184-81bb9b8605e2", w: 2160, h: 3240, alt: "person in red and gold traditional dress" },
  m_mehndi_saree: { id: "1583878544826-8f8c418033ed", w: 5184, h: 3456, alt: "red and gold floral textile" },
  m_mehndi_smile: { id: "1684814070468-c73a55585221", w: 3875, h: 5824, alt: "a woman in a green dress holding her hands up" },
  m_haldi_bride: { id: "1697347816275-83728d258959", w: 6000, h: 4000, alt: "a young girl is getting her face painted" },
  m_haldi_umbrella: { id: "1703045199207-5312874d9e54", w: 4000, h: 6000, alt: "a woman in a yellow dress holding an umbrella" },
  m_haldi_couple: { id: "1752824250595-eef08509c61b", w: 7952, h: 5304, alt: "Couple smiles, covered in something messy" },
  m_haldi_seated: { id: "1703044412425-b1977e3f793f", w: 3694, h: 5542, alt: "a young girl sitting in front of a yellow curtain" },
  m_haldi_shower: { id: "1681717166573-f71589207785", w: 4000, h: 6000, alt: "a woman is covered in yellow powder and water" },
  m_haldi_laugh: { id: "1703044412297-166a93480d1f", w: 3340, h: 5010, alt: "a woman in a yellow dress is smiling" },
  t_bride_silk: { id: "1673413349218-ba4de23c2958", w: 5792, h: 8688, alt: "a woman in a sari and jewelry posing for a picture" },
  t_saree_sea: { id: "1727430228383-aa1fb59db8bf", w: 6336, h: 9504, alt: "A woman in a sari posing for a picture" },
  t_saree_purple: { id: "1641699862936-be9f49b1c38d", w: 3744, h: 5616, alt: "a woman in a purple and gold sari" },
  t_saree_gold: { id: "1619516388835-2b60acc4049e", w: 3648, h: 5472, alt: "woman in red and white sari standing near green trees during daytime" },
  t_saree_sea2: { id: "1727430228383-aa1fb59db8bf", w: 6336, h: 9504, alt: "A woman in a sari posing for a picture" },
  t_saree_fabric: { id: "1588140686379-1b76a52103dc", w: 3024, h: 4032, alt: "red white and blue textile" },
  t_saree_red: { id: "1616756141603-6d37d5cde2a2", w: 5184, h: 3888, alt: "gold and silver beaded bracelet" },
  t_saree_temple: { id: "1618901185975-d59f7091bcfe", w: 6720, h: 4480, alt: "woman in red long sleeve dress sitting on gray concrete bench during daytime" },
  t_ritual_garland: { id: "1647949940712-bfcf82015d9b", w: 5692, h: 4006, alt: "a woman in a yellow dress and a man in a white suit" },
  t_ritual_fire: { id: "1654156577076-e0350ba86cc1", w: 2640, h: 3960, alt: "a close up of two people holding hands" },
  t_ritual_hands: { id: "1597157639073-69284dc0fdaf", w: 4288, h: 2848, alt: "man in white dress shirt holding gold and red crown" },
  t_ritual_offering: { id: "1587271339318-2e78fdf79586", w: 6016, h: 4016, alt: "person holding bouquet of red roses" },
  t_couple_garland: { id: "1733759414886-6b3a5423ceb3", w: 3008, h: 4512, alt: "A man and woman dressed in traditional indian garb" },
  t_couple_seated: { id: "1741201864879-c5e7f81c98b0", w: 7114, h: 4745, alt: "Bride and groom celebrate a hindu wedding ceremony" },
  t_ritual_color: { id: "1601121868898-4581104b29de", w: 7952, h: 5304, alt: "green and blue dragon figurine" },
  t_bride_henna: { id: "1673413348184-102e17df237c", w: 5792, h: 8688, alt: "a woman holding her hands up to her face" },
  t_gopuram_carved: { id: "1705723116788-d11fa6e3f415", w: 3000, h: 4496, alt: "a very tall white building with statues on top of it" },
  t_gopuram_sky: { id: "1723263555706-aadc8555f3bb", w: 3000, h: 4000, alt: "A very tall building with a clock on it's side" },
  t_gopuram_dusk: { id: "1625807161536-27903f2200fa", w: 6000, h: 4000, alt: "lighted street light on top of brown concrete building" },
  t_gopuram_colour: { id: "1619239632374-9e6651c2b7bb", w: 4000, h: 6000, alt: "gray concrete building under blue sky during daytime" },
  t_gopuram_silhouette: { id: "1769160944258-3d281a7f70c8", w: 6000, h: 4000, alt: "Silhouette of a temple against a colorful sunset sky" },
  t_gopuram_green: { id: "1766512774775-4cec70afe3dd", w: 7360, h: 4912, alt: "Elaborate hindu temple tower amidst lush greenery" },
  t_gopuram_detail: { id: "1759851343085-2c52e1d4118d", w: 4160, h: 6240, alt: "Ornate hindu temple tower with colorful sculptures" },
  t_temple_tank: { id: "1674981324574-a0ebb0bef50d", w: 4000, h: 1800, alt: "a large body of water next to a tall building" },
  t_temple_mandapam: { id: "1777732340530-e2aea4bf2ad6", w: 5184, h: 3456, alt: "Ornate temple structure reflected in green water" },
  t_tn_sunset: { id: "1582510003544-4d00b7f74220", w: 5758, h: 3839, alt: "A colorful Hindu temple tower beneath a starry night sky with orange light" },
  t_tn_colour: { id: "1645617936809-dd8f99e37ce1", w: 3378, h: 4485, alt: "a man standing in front of a very tall building" },
  t_tn_stone: { id: "1642516861335-97971622499e", w: 6048, h: 4024, alt: "a very large building with a very tall tower" },
  t_tn_tank: { id: "1544588440-fc7551331160", w: 5558, h: 3498, alt: "pond and buildings during day" },
  t_tn_big: { id: "1566915682737-3e97a7eed93b", w: 4288, h: 2848, alt: "brown concrete castle at daytime" },
  t_tn_tanjore: { id: "1677935085672-997632c0d618", w: 3678, h: 3243, alt: "a group of people standing in front of a tall building" },
  t_tn_corridor: { id: "1605876648885-732765b9021d", w: 4032, h: 3024, alt: "grayscale photo of concrete building" },
  t_tn_mist: { id: "1615196570203-222ade7954da", w: 3831, h: 5747, alt: "high rise building surrounded by trees" },
  t_tn_paddy: { id: "1542911882-c7100ccf771b", w: 3168, h: 4752, alt: "person walking on rice field" },
  t_tn_tower: { id: "1660122405026-02206229acc5", w: 1800, h: 4000, alt: "a tall building with many colorful walls" },
  t_tn_carving: { id: "1616849540275-0bc274e2a474", w: 4000, h: 6000, alt: "brown concrete statue of man" },
  t_temple_gold: { id: "1566915682737-3e97a7eed93b", w: 4288, h: 2848, alt: "brown concrete castle at daytime" },
  t_temple_frame: { id: "1721532862227-6d0a2ca40288", w: 3787, h: 5680, alt: "A group of people standing in front of a building" },
  t_temple_pillars: { id: "1631102006950-64c80c08681e", w: 5184, h: 3456, alt: "people walking on hallway with red carpet" },
  t_temple_blue: { id: "1721532865608-c041a31add0e", w: 4000, h: 6000, alt: "A group of people standing in front of a tall building" },
  t_meenakshi: { id: "1732883247945-896e63ee644a", w: 2831, h: 3654, alt: "A very tall tower with statues on it" },
  t_meenakshi_corridor: { id: "1572146462570-2129a547e6dd", w: 2448, h: 3264, alt: "brown concrete building with waters between" },
  t_kolam_hand: { id: "1739242895556-b1750c6f25de", w: 4000, h: 6000, alt: "A person drawing on the ground with chalk" },
  t_kolam_door: { id: "1694886322013-353f67498ddc", w: 3481, h: 5221, alt: "a woman bending down to pick up something from the ground" },
  t_kolam_dark: { id: "1768341396286-9aed22a17eaf", w: 6010, h: 4007, alt: "A hand touches an om symbol on a dark surface" },
  t_kolam_girls: { id: "1787295779632-0d3689d03b0a", w: 4000, h: 5333, alt: "Three women in traditional Kerala sarees arranging a floral pookalam on green grass" },
  t_rangoli_diya: { id: "1635192592106-77a5aacbe1a3", w: 3000, h: 2263, alt: "a circular arrangement of candles on a floor" },
  t_rangoli_hand: { id: "1700993714468-408700d3599e", w: 4000, h: 5000, alt: "a close up of a person's hand on a rug" },
  t_rangoli_lamps: { id: "1699860807907-d14a60827a25", w: 6960, h: 4640, alt: "a group of lit candles sitting on top of a table" },
  t_diya_hands: { id: "1605292356183-a77d0a9c9d1d", w: 2440, h: 3437, alt: "lighted candle on brown round holder" },
  t_diya_glow: { id: "1730406586742-6fb92613ad46", w: 3074, h: 3903, alt: "A person holding a lit candle in their hands" },
  t_diya_single: { id: "1574266742257-41460b7992ee", w: 6000, h: 4000, alt: "lighted scented candle" },
  t_diya_many: { id: "1662720868850-e60cefb03201", w: 6016, h: 4000, alt: "a group of candles" },
  t_diya_rows: { id: "1577083753695-e010191bacb5", w: 6000, h: 4000, alt: "Lit clay oil lamps on a decorative tray surrounded by scattered flower petals" },
  t_lamp_brass: { id: "1775427528127-a66ce3bb2bcb", w: 7952, h: 5304, alt: "A brass oil lamp with two flames burning" },
  t_lamp_row: { id: "1771257329173-78c40fe3b886", w: 6000, h: 4000, alt: "Many lit candles in brass holders on a dark surface" },
  t_lamp_fire: { id: "1783255571174-d329a3895407", w: 2497, h: 3745, alt: "Hands holding a traditional brass lamp with multiple flames" },
  t_lamp_many: { id: "1771929712047-3e7022669175", w: 5841, h: 3772, alt: "Many brass oil lamps lit with flickering flames" },
  t_jasmine_bunch: { id: "1722435692972-e875586a65b1", w: 4000, h: 2252, alt: "A bush with white flowers and green leaves" },
  t_jasmine_carpet: { id: "1618510355097-77b432ca8436", w: 3448, h: 4592, alt: "white and green flower petals" },
  t_jasmine_white: { id: "1623171403798-51cc000d569a", w: 3872, h: 2592, alt: "a close up of white flowers with green leaves" },
  t_jasmine_star: { id: "1649674635709-a08fae8d64fb", w: 3456, h: 5184, alt: "a close up of a white flower with green leaves" },
  t_jasmine_garland: { id: "1772127822454-8566c23084df", w: 6336, h: 9504, alt: "Jasmine garland with pearls on a table" },
  t_marigold_strings: { id: "1789971649652-ae5dfeeaa7b4", w: 3265, h: 4898, alt: "Hanging garlands of orange marigolds and white jasmine flowers in a row" },
  t_marigold_heap: { id: "1788357928572-adbdfa7f8613", w: 3024, h: 4032, alt: "A pile of vibrant yellow marigolds and deep red rose petals" },
  t_marigold_hands: { id: "1771992228898-79342c9c1c39", w: 6960, h: 4640, alt: "Hands with henna and marigold garlands" },
  t_marigold_market: { id: "1760192158969-fba5f503404f", w: 4361, h: 6542, alt: "Close-up of colorful indian festival garlands with lotus charms" },
  t_dance_red: { id: "1764014792668-bc484714744f", w: 2477, h: 3715, alt: "A dancer in traditional indian costume performs on stage" },
  t_dance_duo: { id: "1746983062953-74c19d0dfc5d", w: 4896, h: 3264, alt: "Two women perform traditional indian dance" },
  t_dance_yellow: { id: "1722440044170-8df784901428", w: 5304, h: 7952, alt: "A woman in a yellow and red sari" },
  t_dance_pose: { id: "1783859503944-e989da3d3218", w: 2580, h: 3870, alt: "Indian classical dancer in traditional red and green costume" },
  t_dance_temple: { id: "1645709793326-f68ba6e87b03", w: 2000, h: 2998, alt: "a woman in a colorful dress standing in front of a statue" },
  t_dance_dark: { id: "1764014792666-0f9e3c8442a9", w: 2949, h: 4423, alt: "A woman performs a traditional indian dance" },
  t_dance_street: { id: "1768491815837-87a90744f9e6", w: 3593, h: 2395, alt: "Young dancer in traditional indian costume performs gracefully" },
  t_dance_namaste: { id: "1774425243343-09786fbbfe84", w: 4000, h: 6000, alt: "Two dancers in traditional indian attire with hands clasped" },
  t_jewel_red: { id: "1724594963412-d98c3cd9eab6", w: 3600, h: 2400, alt: "A white pillow with a ring on top of it" },
  t_jewel_emerald: { id: "1724594888502-34f2b647ce33", w: 2400, h: 3600, alt: "A white pillow with red and green beads on it" },
  t_jewel_set: { id: "1724594746613-3676fae25675", w: 3600, h: 2400, alt: "A close up of a white pillow on a red surface" },
  t_jewel_temple: { id: "1677084214263-13a2ef96a54c", w: 4000, h: 6000, alt: "a woman in a black and gold outfit" },
  t_jewel_smile: { id: "1733937108021-d5db469f2216", w: 5029, h: 7539, alt: "A woman in a yellow and red bridal outfit" },
  t_mehndi_red: { id: "1730003873829-09b4b16444c1", w: 6000, h: 4000, alt: "A close up of a woman's hands with hennap" },
  t_manjal_bride: { id: "1697347816275-83728d258959", w: 6000, h: 4000, alt: "a young girl is getting her face painted" },
  t_manjal_shower: { id: "1681717166573-f71589207785", w: 4000, h: 6000, alt: "a woman is covered in yellow powder and water" },
  t_manjal_pot: { id: "1671339911435-9c5b004eb5bf", w: 6000, h: 3376, alt: "a person holding a wooden stick and a clay pot" },
  // District landmarks (d_), shown on the district pickers.
  d_madurai: { id: "1677434654722-69e7ba88b4ef", w: 4000, h: 6000, alt: "Meenakshi Amman temple gopuram crowded with painted deities, Madurai" },
  d_madurai_2: { id: "1732883247945-896e63ee644a", w: 4000, h: 5160, alt: "A tall gopuram of Meenakshi Amman temple against the sky, Madurai" },
  d_madurai_3: { id: "1692173248120-59547c3d4653", w: 5521, h: 4000, alt: "Meenakshi Amman temple gopuram rising above the trees, Madurai" },
  d_chennai: { id: "1563715493579-e0b3e0493b60", w: 4000, h: 4140, alt: "Kapaleeshwarar temple gopuram under blue skies, Mylapore, Chennai" },
  d_chennai_2: { id: "1724992609113-bb30249a2573", w: 6000, h: 4000, alt: "Aerial view of Chennai with Marina beach in the background" },
  d_chennai_3: { id: "1570553305204-149983b3d081", w: 4000, h: 7110, alt: "A wave breaking at golden hour on the Chennai coast" },
  d_coimbatore: { id: "1609609830354-8f615d61b9c8", w: 6000, h: 3375, alt: "The Adiyogi Shiva statue against a blue sky, Isha Yoga Center, Coimbatore" },
  d_coimbatore_2: { id: "1749059193981-b8f50a78e7dd", w: 6000, h: 4000, alt: "The Adiyogi statue under a cloudy sky, Coimbatore" },
  d_coimbatore_3: { id: "1595433306946-233f47e4af3a", w: 6000, h: 4000, alt: "Misty Western Ghats foothills at golden hour near Coimbatore" },
  d_thanjavur: { id: "1759134334340-9398d9814bcb", w: 4000, h: 6000, alt: "The vimana of Brihadeeswarar temple, Thanjavur" },
  d_thanjavur_2: { id: "1759134334610-488eb3937c82", w: 6000, h: 4000, alt: "Brihadeeswarar temple complex under a cloudy sky, Thanjavur" },
  d_thanjavur_3: { id: "1668766036774-2a9f3ba68fc6", w: 6000, h: 8000, alt: "Stone gateway with Brihadeeswarar temple behind, Thanjavur" },
  d_salem: { id: "1565195160611-251c9f88dc9c", w: 6000, h: 3375, alt: "Green-leafed hills of Yercaud, Salem" },
  d_salem_2: { id: "1644902027101-b04200c6ea38", w: 3000, h: 4000, alt: "A hillside village among the forests of Yercaud, Salem" },
  d_salem_3: { id: "1658417992443-cb5580571eab", w: 4000, h: 3000, alt: "Mountain ranges stretching into the haze near Yercaud" },
  d_tirunelveli: { id: "1728454574591-7f04866da195", w: 4330, h: 5773, alt: "The Thamirabarani river winding between green banks, Tirunelveli" },
  d_tirunelveli_2: { id: "1603766806347-54cdf3745953", w: 6000, h: 4000, alt: "A carved stone temple shrine in warm golden-hour light" },
  d_tirunelveli_3: { id: "1644061923021-96308e055db7", w: 6000, h: 4000, alt: "Tall green grass under a blue sky near Tirunelveli" },
  d_theni: { id: "1698338324356-65f03bf40bbd", w: 6000, h: 8000, alt: "Tea plantation rows on the hills near Theni" },
  d_theni_2: { id: "1697105736790-72114a1ad088", w: 4000, h: 6000, alt: "A lush green valley below the hills, Theni" },
  d_theni_3: { id: "1698338123678-21b665ff680c", w: 4032, h: 3024, alt: "Rolling tea estates in the hills near Theni" },
  d_dindigul: { id: "1734007741768-0d55ed0cc02b", w: 3653, h: 5479, alt: "Pillar Rocks wrapped in mist, Kodaikanal" },
  d_dindigul_2: { id: "1692792284356-f80113facd09", w: 6000, h: 4000, alt: "A Kodaikanal hillside covered in fog and cloud" },
  d_dindigul_3: { id: "1682868485021-02db6876225b", w: 6000, h: 3375, alt: "A village on a mountainside near Kodaikanal" },
  e_commercial: { id: "1697301439930-2405c5347e1f", w: 4000, h: 6000, alt: "A cologne bottle and its box lit for a product advertisement" },
  e_commercial_2: { id: "1631573576452-a073df952614", w: 4000, h: 6000, alt: "A perfume bottle on a table in studio light" },
  e_corporate: { id: "1775113586139-b583cc93517f", w: 6000, h: 4000, alt: "A speaker at a podium during a corporate event" },
  e_corporate_2: { id: "1562649268-bd8fa4cf7ad7", w: 6000, h: 4000, alt: "A team standing together on a conference stage" },
  // Bumpy Tales (maternity) and drone placeholders, picked 21 Oct 2026; photographers in docs/credits.md.
  m_mat_blue: { id: "1662465362311-9cd96e8f10db", w: 2210, h: 3984, alt: "An expectant mother in a blue gown with a flower crown among leaves" },
  m_mat_leaves: { id: "1662465375290-3c3162da65fd", w: 3984, h: 2656, alt: "An expectant mother in blue sitting on autumn leaves" },
  m_mat_bench: { id: "1662465217423-de879dbb6b37", w: 3984, h: 2656, alt: "An expectant mother resting on a park bench, black and white" },
  m_mat_lake: { id: "1590781829769-d32d5ad883a2", w: 3648, h: 5472, alt: "An expectant mother in white sitting on a boat by a lake" },
  m_mat_field: { id: "1538678867871-8a43e7487746", w: 4016, h: 6016, alt: "An expectant mother in a sunlit field at golden hour" },
  m_mat_door: { id: "1568043625493-2b0633c7c491", w: 5760, h: 3840, alt: "An expectant mother in green holding her bump before a wooden door" },
  m_mat_bw: { id: "1663331336212-f2c7eeeedbfa", w: 3936, h: 2624, alt: "Hands cradling a baby bump, warm black and white" },
  m_drone_couple: { id: "1640020107930-b5a8f9f91ccf", w: 2500, h: 2500, alt: "A drone filming a couple in a wheat field" },
  m_aerial_night: { id: "1718624787946-addf7aedc3ae", w: 4032, h: 2268, alt: "An aerial view of a crowd around a lit stage at night" },
  // Outdoor looks and Madurai outdoor venues (v_), picked 21 Oct 2026; photographers in docs/credits.md.
  // Venue shots are generic scenes of the same kind of place, never the venue's own photos or signage.
  t_look_kasavu: { id: "1774814324523-70073c02e6ad", w: 3863, h: 5150, alt: "A couple in a cream and gold silk saree and veshti, posed by an old tree" },
  m_look_beach: { id: "1615966650071-855b15f29ad1", w: 3496, h: 2100, alt: "A couple silhouetted dancing on the shore at sunset" },
  m_look_forest: { id: "1791138690664-445f9f7ac1a8", w: 4672, h: 7008, alt: "A couple embracing among trees in soft early light" },
  v_wedding_lawn: { id: "1744805624890-9931ebb50428", w: 2656, h: 3984, alt: "A garden lawn set for a wedding with a floral arch and seating" },
  v_madurai_rock: { id: "1696566904668-753b716e44d2", w: 6000, h: 4000, alt: "A rocky temple hill above the trees, Madurai" },
  v_chettinad_court: { id: "1660915223003-7df0db2e57d8", w: 4928, h: 3264, alt: "A Chettinad-style courtyard with red tiled roofs and pillared verandas" },
  v_resort_lawn: { id: "1717403129691-09ef4110c4b1", w: 3376, h: 6000, alt: "A green resort lawn with a tiled-roof cottage among trees" },
  // About page founders: placeholders until the client sends her and his own portraits (replace in admin CMS).
  founder_her: { id: "1780504862918-4af793b70852", w: 6000, h: 4000, alt: "Co-founder of the studio, smiling with her camera" },
  founder_him: { id: "1603574670812-d24560880210", w: 2624, h: 2624, alt: "Co-founder of the studio, holding his camera" },
} satisfies Record<string, Photo>

export type ImgKey = keyof typeof IMG

/** Build a sized Unsplash URL. Pass h to force a crop, otherwise the natural ratio is kept. */
/**
 * Stock photo for each option card in the cart. Placeholder imagery: Phase 5
 * swaps these for curated shots, one line each.
 */
export const ITEM_PHOTO: Partial<Record<CatalogueId, ImgKey>> = {
  trad_photo: 'm_cam_hands', trad_video: 'm_cam_lens',
  candid_couple: 'm_couple_field', candid_family: 't_ritual_garland', candid_guests: 'm_rec_party',
  vid_documentary: 'm_cam_dark', vid_moments: 'm_haldi_laugh', vid_cinematic: 'm_couple_mist',
  portrait_hour: 'm_baby_family', candid_individual: 'm_bride_smile',
  drone: 'm_drone_couple', drone_fpv: 'm_aerial_night', pendrive: 'm_cam_eye', semi_candid_video: 'm_couple_dance', reels: 'm_couple_yellow',
  einvite: 't_kolam_door', einvite_premium: 't_rangoli_lamps', ledwall: 'm_rec_hall', photobooth: 'm_bday_hats', selfie360: 'm_rec_dance',
  wooden_box: 'm_album_black', album_dual: 'm_album_linen', album_extra_5: 'm_album_open',
  frame_a4: 'm_couple_white', frame_a3: 'm_couple_royal', frame_12x18: 'm_bride_red', frame_16x24: 't_couple_garland', frame_20x30: 'm_couple_fort',
  magazine: 'm_album_spread', minibook: 'm_album_open', calendar: 't_diya_rows',
  prepost_wedding: 'm_couple_lake', outdoor_couple: 'm_couple_garden', outdoor_baby: 'm_baby_smile', outdoor_maternity: 'm_mat_blue',
  model_portfolio: 'm_bride_studio', commercial_shoot: 'e_commercial',
  look_temple: 't_look_kasavu', look_beach: 'm_look_beach', look_meadow: 'm_look_forest', outdoor_mini: 'm_cp_laugh',
}

/**
 * Admin replacements, keyed by photo slot. Set from the store (cms.images) so
 * every call site, including plain <img src={photoUrl(...)}>, shows the
 * studio's own photo without touching the fixed catalogue above.
 */
let OVERRIDES: Partial<Record<ImgKey, string>> = {}
export function setImageOverrides(next: Partial<Record<ImgKey, string>> | undefined) {
  OVERRIDES = next ?? {}
}
export const imageOverride = (key: ImgKey): string | undefined => OVERRIDES[key]

/** A stock photo key, or the URL of a real photo (an order's uploaded proofs, S4). */
export type PhotoRef = ImgKey | (string & {})
export const isImgKey = (ref: string): ref is ImgKey => Object.prototype.hasOwnProperty.call(IMG, ref)
/** Image URL for either kind: stock keys go through photoUrl, real photos are used as they are. */
export const photoSrc = (ref: PhotoRef, w: number, h?: number) => (isImgKey(ref) ? photoUrl(ref, w, h) : ref)

export function photoUrl(key: ImgKey, w: number, h?: number, q = 72): string {
  const o = OVERRIDES[key]
  if (o) return o
  const p = IMG[key]
  const crop = h ? `&h=${h}&fit=crop&crop=faces,entropy` : ''
  return `https://images.unsplash.com/photo-${p.id}?w=${w}${crop}&q=${q}&auto=format`
}

/** Responsive candidates for the stock photo; none for an admin URL, whose sizes we do not know. */
export function photoSrcSet(key: ImgKey, widths = [480, 800, 1200, 1800], ratio?: number): string | undefined {
  if (OVERRIDES[key]) return undefined
  return widths.map(w => `${photoUrl(key, w, ratio ? Math.round(w / ratio) : undefined)} ${w}w`).join(', ')
}

export function photoRatio(key: ImgKey): number {
  return IMG[key].w / IMG[key].h
}

/** Several photos per district, cycled in the district pickers. First entry is the hero shot. */
export const DISTRICT_GALLERY: Record<string, ImgKey[]> = {
  madurai: ['d_madurai', 'd_madurai_2', 'd_madurai_3'],
  chennai: ['d_chennai', 'd_chennai_2', 'd_chennai_3'],
  coimbatore: ['d_coimbatore', 'd_coimbatore_2', 'd_coimbatore_3'],
  thanjavur: ['d_thanjavur', 'd_thanjavur_2', 'd_thanjavur_3'],
  salem: ['d_salem', 'd_salem_2', 'd_salem_3'],
  tirunelveli: ['d_tirunelveli', 'd_tirunelveli_2', 'd_tirunelveli_3'],
  theni: ['d_theni', 'd_theni_2', 'd_theni_3'],
  dindigul: ['d_dindigul', 'd_dindigul_2', 'd_dindigul_3'],
}

