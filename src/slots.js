// 所有槽位位于同一个 SVG 坐标系。最窄树冠的相邻中心间距仍大于挂件直径。
export const slots = [
  [0, 122],
  [-38, 188],
  [38, 188],
  [-70, 258],
  [0, 258],
  [70, 258],
  [-104, 332],
  [-35, 332],
  [35, 332],
  [104, 332],
  [-138, 409],
  [-69, 409],
  [0, 409],
  [69, 409],
  [138, 409],
]
const preferred = { star: 0, ball: 8, letter: 3, sock: 13, custom: 4 }
export function place(messages) {
  const taken = new Set()
  return messages.map((m) => {
    let i = preferred[m.ornamentType]
    for (let n = 0; taken.has(i) && n < slots.length; n++) i = (i + 7) % slots.length
    taken.add(i)
    return { ...m, slot: i }
  })
}
