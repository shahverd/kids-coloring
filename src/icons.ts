/** Two grown-ups and a child: the sign of the parents' button. */
export const familyIcon = `<svg class="family" viewBox="0 0 48 36" aria-hidden="true">
  <g stroke="#17324d" stroke-width="2.5" stroke-linejoin="round">
    <path d="M2 34 v-8 a9 9 0 0 1 18 0 v8Z" fill="#38b6ff"/><circle cx="11" cy="9" r="7" fill="#ffd9b3"/>
    <path d="M28 34 v-8 a9 9 0 0 1 18 0 v8Z" fill="#ff5fa2"/><circle cx="37" cy="9" r="7" fill="#ffd9b3"/>
    <path d="M17 34 v-4 a7 7 0 0 1 14 0 v4Z" fill="#ffd93b"/><circle cx="24" cy="18" r="5.500" fill="#ffd9b3"/>
  </g>
</svg>`;

/** Hand-drawn icons: the same on every phone (emoji are not). */
const shapes = {
  tree: '<path d="M21 30H27V43H21Z" fill="#c98d5b"/><path d="M24 4C13 4 11 13 13 15C3 18 7 33 17 31Q24 36 31 31C42 33 45 18 35 15C38 11 35 4 24 4Z" fill="#5ccf63"/>',
  fish: '<path d="M33 24L45 13L43 35Z" fill="#ff9a3d"/><path d="M4 24C12 9 30 11 37 24C30 37 12 39 4 24Z" fill="#38b6ff"/><circle cx="13" cy="22" r="2" fill="#17324d"/>',
  rocket: '<path d="M16 26L7 38L17 35ZM32 26L41 38L31 35Z" fill="#ff5a76"/><path d="M24 4C33 11 33 24 30 37H18C15 24 15 11 24 4Z" fill="#fff"/><circle cx="24" cy="19" r="5" fill="#38b6ff"/><path d="M19 39Q24 49 29 39Z" fill="#ffd93b"/>',
  crayon: '<path d="M8 40L10 30L30 8Q34 5 39 10Q43 14 40 18L18 38Z" fill="#ff5a76"/><path d="M8 40L10 30L18 38Z" fill="#ffd9b3"/><path d="M26 13L35 22" fill="none"/>',
  picture: '<path d="M5 9Q24 6 43 9Q45 24 43 39Q24 42 5 39Q3 24 5 9Z" fill="#fff"/><circle cx="15" cy="18" r="5" fill="#ffd93b"/><path d="M7 37L19 25L26 32L33 23L42 36Q24 40 7 37Z" fill="#5ccf63"/>',
  palette: '<path d="M24 5C9 5 3 17 5 27C8 42 22 45 26 41C30 37 24 32 31 30C40 30 45 28 44 20C42 10 34 5 24 5Z" fill="#ffd9b3"/><circle cx="15" cy="17" r="4" fill="#ff5a76"/><circle cx="27" cy="13" r="4" fill="#38b6ff"/><circle cx="36" cy="20" r="4" fill="#5ccf63"/><circle cx="14" cy="29" r="4" fill="#ffd93b"/>',
  numbers: '<path d="M6 6H42V42H6Z" fill="#38b6ff"/><path d="M16 17L22 13V36M28 17Q36 9 37 19L28 35H38" fill="none"/>',
  brush: '<path d="M30 6L40 16L22 32L15 25Z" fill="#38b6ff"/><path d="M15 25L22 32Q18 44 5 43Q11 38 9 33Q10 27 15 25Z" fill="#ff5fa2"/>',
  shirt: '<path d="M16 7L5 15L11 24L14 21V42H34V21L37 24L43 15L32 7Q24 15 16 7Z" fill="#ff9a3d"/>',
  paw: '<circle cx="12" cy="21" r="6" fill="#c98d5b"/><circle cx="21" cy="11" r="6" fill="#c98d5b"/><circle cx="33" cy="13" r="6" fill="#c98d5b"/><circle cx="39" cy="25" r="6" fill="#c98d5b"/><path d="M13 38Q16 24 26 25Q37 27 35 38Q31 45 25 40Q17 45 13 38Z" fill="#c98d5b"/>',
  apple: '<path d="M24 15C10 7 3 22 10 34C16 46 22 40 24 40C26 40 32 46 38 34C45 22 38 7 24 15Z" fill="#ff5a76"/><path d="M24 14Q23 8 28 4" fill="none"/><path d="M28 9Q35 3 39 8Q33 14 28 9Z" fill="#5ccf63"/>',
  shapes: '<path d="M14 5L25 24H3Z" fill="#ffd93b"/><circle cx="34" cy="17" r="10" fill="#ff5fa2"/><path d="M13 28H35V44H13Z" fill="#38b6ff"/>',
  truck: '<path d="M4 12H28V34H4Z" fill="#ff5a76"/><path d="M28 19H38L44 27V34H28Z" fill="#ffd93b"/><circle cx="13" cy="36" r="6" fill="#fff"/><circle cx="35" cy="36" r="6" fill="#fff"/>',
  star: '<path d="M24 4L30 17L44 18L33 28L37 42L24 34L11 42L15 28L4 18L18 17Z" fill="#ffd93b"/>',
  sparkle: '<path d="M22 4Q25 20 40 24Q25 28 22 44Q19 28 4 24Q19 20 22 4Z" fill="#ffd93b"/><path d="M38 4Q39 10 45 12Q39 14 38 20Q37 14 31 12Q37 10 38 4Z" fill="#fff"/>',
  rainbow: '<path d="M3 40A21 21 0 0 1 45 40H36A12 12 0 0 0 12 40Z" fill="#ff5a76"/><path d="M8 40A16 16 0 0 1 40 40H36A12 12 0 0 0 12 40Z" fill="#ffd93b"/>',
  cup: '<path d="M14 6H34V18Q33 30 24 30Q15 30 14 18Z" fill="#ffd93b"/><path d="M14 10H6Q6 22 16 22M34 10H42Q42 22 32 22" fill="none"/><path d="M20 30H28L30 42H18Z" fill="#ff9a3d"/>',
  note: '<path d="M18 36V10L40 5V31" fill="none"/><circle cx="12" cy="36" r="7" fill="#ff5fa2"/><circle cx="34" cy="31" r="7" fill="#38b6ff"/>',
  snail: '<circle cx="20" cy="26" r="14" fill="#ff9a3d"/><path d="M20 26Q27 26 25 20Q20 14 14 20Q9 28 18 34" fill="none"/><path d="M4 41H38Q45 40 43 24L36 25Q37 35 30 37Z" fill="#5ccf63"/><path d="M38 24L35 14M43 24L45 13" fill="none"/>',
  again: '<path d="M38 18A16 16 0 1 0 40 28" fill="none"/><path d="M41 6V20H27Z" fill="#38b6ff"/>',
  cross: '<path d="M11 11L37 37M37 11L11 37" fill="none"/>',
  lens: '<circle cx="20" cy="20" r="14" fill="#fff"/><path d="M30 30L43 43" fill="none"/><path d="M13 20H27M20 13V27" fill="none"/>',
  download: '<path d="M24 6V29M13 20L24 31L35 20" fill="none"/><path d="M7 34V42H41V34" fill="none"/>',
};
export type IconName = keyof typeof shapes;
export const icon = (name: IconName) => `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true"><g stroke="#17324d" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${shapes[name]}</g></svg>`;
