// Built-in black-and-white outline pictures, drawn on a 100 x 100 canvas.
// The same SVG text is used on screen now and in the PDF later.
// ty = vertical centre (0-100) for a letter written inside the picture.
export const PICTURES = [
  { id: 'apple', label: 'Apple', ty: 60, d: '<path d="M50 30C40 20 12 22 12 55C12 80 30 95 40 93C46 91 54 91 60 93C70 95 88 80 88 55C88 22 60 20 50 30Z"/><path d="M50 30C50 20 52 12 58 7"/><path d="M52 18C42 8 32 10 28 13C34 22 44 23 52 18Z"/>' },
  { id: 'banana', label: 'Banana', ty: 66, d: '<path d="M76 14L86 16C96 50 70 92 14 78L12 70C45 68 70 48 76 14Z"/><path d="M76 14L78 6L86 8L86 16"/>' },
  { id: 'mango', label: 'Mango', ty: 58, d: '<path d="M58 22C82 18 94 40 86 62C76 88 42 98 22 84C6 72 14 56 28 48C40 40 40 26 58 22Z"/><path d="M60 22L62 10"/><path d="M62 14C70 4 82 6 86 10C80 20 70 20 62 14Z"/>' },
  { id: 'orange', label: 'Orange', ty: 58, d: '<circle cx="50" cy="57" r="36"/><path d="M50 21L50 12"/><path d="M50 18C58 6 72 8 76 12C68 22 58 24 50 18Z"/><path d="M42 24L50 21L58 24"/>' },
  { id: 'grapes', label: 'Grapes', ty: 50, d: '<circle cx="28" cy="36" r="12" fill="#fff"/><circle cx="50" cy="36" r="12" fill="#fff"/><circle cx="72" cy="36" r="12" fill="#fff"/><circle cx="39" cy="56" r="12" fill="#fff"/><circle cx="61" cy="56" r="12" fill="#fff"/><circle cx="50" cy="76" r="12" fill="#fff"/><path d="M50 24L50 8"/><path d="M50 14C60 4 72 8 76 12"/>' },
  { id: 'guava', label: 'Guava', ty: 62, d: '<path d="M50 18C62 18 62 34 74 44C92 60 84 92 50 92C16 92 8 60 26 44C38 34 38 18 50 18Z"/><path d="M50 18L50 8"/><path d="M50 13C60 4 70 8 74 12C66 20 56 20 50 13Z"/><path d="M45 92L43 97M50 92L50 98M55 92L57 97"/>' },
  { id: 'carrot', label: 'Carrot', ty: 45, d: '<path d="M30 30C45 20 68 32 66 44L20 94C16 96 14 92 15 89Z"/><path d="M56 30C52 16 56 8 62 6C66 14 64 24 56 30C62 18 76 12 82 16C78 26 68 32 56 30C68 28 82 32 86 40C76 46 62 40 56 30"/><path d="M34 52L44 56M26 70L34 74"/>' },
  { id: 'tomato', label: 'Tomato', ty: 60, d: '<ellipse cx="50" cy="58" rx="40" ry="34"/><path d="M50 26L36 20L42 30L28 36L45 34L50 44L55 34L72 36L58 30L64 20Z"/><path d="M50 26L52 12"/>' },
  { id: 'leaf', label: 'Leaf', ty: 50, d: '<path d="M14 86C10 40 40 10 90 10C92 60 62 92 14 86Z"/><path d="M6 94L70 30"/>' },
  { id: 'flower', label: 'Flower', ty: 50, d: '<circle cx="50" cy="22" r="18"/><circle cx="77" cy="42" r="18"/><circle cx="67" cy="74" r="18"/><circle cx="33" cy="74" r="18"/><circle cx="23" cy="42" r="18"/><circle cx="50" cy="50" r="19" fill="#fff"/>' },
  { id: 'tree', label: 'Tree', ty: 36, d: '<path d="M42 64L40 94L60 94L58 64"/><path d="M30 66C10 68 4 46 20 38C14 18 36 8 46 16C58 0 86 12 80 34C98 40 94 68 70 66C62 72 38 72 30 66Z"/>' },
  { id: 'fish', label: 'Fish', ty: 50, d: '<path d="M8 50C24 20 60 20 74 50C60 80 24 80 8 50Z"/><path d="M74 50L94 30L94 70Z"/><circle cx="23" cy="45" r="3"/>' },
  { id: 'cat', label: 'Cat', ty: 56, d: '<path d="M20 46L18 12L38 28C46 25 54 25 62 28L82 12L80 46C92 70 74 90 50 90C26 90 8 70 20 46Z"/><circle cx="37" cy="52" r="3"/><circle cx="63" cy="52" r="3"/><path d="M46 63L54 63L50 68ZM50 68C48 76 42 76 40 72M50 68C52 76 58 76 60 72M32 66L8 62M32 72L10 76M68 66L92 62M68 72L90 76"/>' },
  { id: 'ball', label: 'Ball', ty: 50, d: '<circle cx="50" cy="50" r="40"/><path d="M50 10C28 30 28 70 50 90M50 10C72 30 72 70 50 90M10 50L90 50"/>' },
  { id: 'house', label: 'House', ty: 68, d: '<path d="M8 46L50 10L92 46Z"/><path d="M18 46L18 92L82 92L82 46"/><path d="M41 92L41 66L59 66L59 92"/>' },
  { id: 'sun', label: 'Sun', ty: 50, d: '<circle cx="50" cy="50" r="24"/><path d="M50 4L50 18M50 82L50 96M4 50L18 50M82 50L96 50M18 18L28 28M72 72L82 82M82 18L72 28M28 72L18 82"/>' },
  { id: 'star', label: 'Star', ty: 56, d: '<path d="M50 4L62 36L96 38L70 59L79 93L50 74L21 93L30 59L4 38L38 36Z"/>' },
  { id: 'heart', label: 'Heart', ty: 46, d: '<path d="M50 90C20 68 6 52 6 33C6 8 40 4 50 28C60 4 94 8 94 33C94 52 80 68 50 90Z"/>' },
  { id: 'circle', label: 'Circle', ty: 50, d: '<circle cx="50" cy="50" r="42"/>' },
  { id: 'square', label: 'Square', ty: 50, d: '<rect x="10" y="10" width="80" height="80"/>' },
  { id: 'triangle', label: 'Triangle', ty: 62, d: '<path d="M50 8L94 90L6 90Z"/>' },
];

export const SHAPES = ['circle', 'apple', 'star', 'heart', 'square', 'flower'];

// A picture reference is either 'b:<id>' (built in) or the file path of an uploaded image.
export const builtIn = (ref) => (ref && ref.startsWith('b:') ? PICTURES.find((p) => p.id === ref.slice(2)) : null);

export const svgOf = (p, strokeWidth = 2.5) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="#111" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round">${p.d}</svg>`;