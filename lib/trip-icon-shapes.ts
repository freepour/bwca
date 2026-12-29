// Line drawings for the home-screen icon, on a 24x24 grid. Shapes are from
// Lucide (ISC licence), the icon set the rest of the app uses.
export type IconNode = [tag: string, attrs: Record<string, string>]

export const ICON_SHAPES: Record<string, IconNode[]> = {
  "van": [
    [
      "rect",
      {
        "width": "4",
        "height": "4",
        "x": "2",
        "y": "9"
      }
    ],
    [
      "rect",
      {
        "width": "4",
        "height": "10",
        "x": "10",
        "y": "9"
      }
    ],
    [
      "path",
      {
        "d": "M18 19V9a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v8a2 2 0 0 0 2 2h2"
      }
    ],
    [
      "circle",
      {
        "cx": "8",
        "cy": "19",
        "r": "2"
      }
    ],
    [
      "path",
      {
        "d": "M10 19h12v-2"
      }
    ]
  ],
  "tent": [
    [
      "path",
      {
        "d": "M3.5 21 14 3"
      }
    ],
    [
      "path",
      {
        "d": "M20.5 21 10 3"
      }
    ],
    [
      "path",
      {
        "d": "M15.5 21 12 15l-3.5 6"
      }
    ],
    [
      "path",
      {
        "d": "M2 21h20"
      }
    ]
  ],
  "camera": [
    [
      "path",
      {
        "d": "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"
      }
    ],
    [
      "circle",
      {
        "cx": "12",
        "cy": "13",
        "r": "3"
      }
    ]
  ],
  "mountain": [
    [
      "path",
      {
        "d": "m8 3 4 8 5-5 5 15H2L8 3z"
      }
    ]
  ],
  "sailboat": [
    [
      "path",
      {
        "d": "M22 18H2a4 4 0 0 0 4 4h12a4 4 0 0 0 4-4Z"
      }
    ],
    [
      "path",
      {
        "d": "M21 14 10 2 3 14h18Z"
      }
    ],
    [
      "path",
      {
        "d": "M10 2v16"
      }
    ]
  ],
  "palm": [
    [
      "path",
      {
        "d": "M13 8c0-2.76-2.46-5-5.5-5S2 5.24 2 8h2l1-1 1 1h4"
      }
    ],
    [
      "path",
      {
        "d": "M13 7.14A5.82 5.82 0 0 1 16.5 6c3.04 0 5.5 2.24 5.5 5h-3l-1-1-1 1h-3"
      }
    ],
    [
      "path",
      {
        "d": "M5.89 9.71c-2.15 2.15-2.3 5.47-.35 7.43l4.24-4.25.7-.7.71-.71 2.12-2.12c-1.95-1.96-5.27-1.8-7.42.35z"
      }
    ],
    [
      "path",
      {
        "d": "M11 15.5c.5 2.5-.17 4.5-1 6.5h4c2-5.5-.5-12-1-14"
      }
    ]
  ]
}
