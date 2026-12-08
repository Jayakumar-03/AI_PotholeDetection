/**
 * Pure vector geometry for VIT Chennai campus (1024 × 767 coordinate space),
 * traced directly from the campus layout without POI dots or raster noise.
 */

export interface VectorPolygon {
  id: string;
  points: string;
  kind: 'water' | 'park' | 'academic' | 'hostel' | 'facility';
}

export interface VectorRoad {
  id: string;
  points: string;
  kind: 'highway' | 'outer' | 'campus' | 'path';
}

export interface VectorRoundabout {
  cx: number;
  cy: number;
  r: number;
}

export interface VectorLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  size: number;
  tone: 'dark' | 'light' | 'muted';
  bold?: boolean;
}

export interface VectorMapData {
  viewBoxWidth: number;
  viewBoxHeight: number;
  campusBoundary: string;
  water: VectorPolygon[];
  parks: VectorPolygon[];
  roads: VectorRoad[];
  roundabouts: VectorRoundabout[];
  buildings: VectorPolygon[];
  labels: VectorLabel[];
}

export const VIT_CHENNAI_VECTOR: VectorMapData = {
  viewBoxWidth: 1024,
  viewBoxHeight: 767,

  campusBoundary:
    '112,198 255,206 315,274 415,250 516,276 520,290 648,338 694,196 646,144 700,34 736,33 768,72 986,254 944,326 766,240 628,522 556,588 486,566 460,628 492,670 416,754 354,692 258,594 270,484 206,444 236,372 130,354 140,276 90,258',

  water: [
    {
      id: 'lake-ne',
      kind: 'water',
      points: '734,0 1024,0 1024,242 986,254 768,72 736,33 712,24',
    },
    {
      id: 'lake-se',
      kind: 'water',
      points: '862,665 900,674 912,720 932,750 960,767 844,767',
    },
    {
      id: 'pond-admin',
      kind: 'water',
      points: '322,622 338,617 356,620 368,628 364,638 352,642 338,642 325,642 320,633',
    },
  ],

  parks: [
    {
      id: 'north-square',
      kind: 'park',
      points: '352,284 363,286 371,297 366,311 356,318 344,309 344,293',
    },
    {
      id: 'field-west',
      kind: 'park',
      points: '264,388 292,386 295,412 280,418 286,439 304,432 305,454 316,458 318,472 303,478 296,456 274,452 260,428 269,418',
    },
    {
      id: 'field-center',
      kind: 'park',
      points: '315,412 339,404 354,412 365,452 359,472 337,477 325,470 314,421',
    },
    {
      id: 'field-gazebo',
      kind: 'park',
      points: '379,438 416,449 464,461 478,478 449,500 400,506 380,470',
    },
    {
      id: 'lawn-gazebo-s',
      kind: 'park',
      points: '395,509 428,506 445,510 438,523 394,517',
    },
  ],

  roads: [
    // Major western highway
    { id: 'vandalur-hw-1', kind: 'highway', points: '0,298 408,767' },
    { id: 'vandalur-hw-2', kind: 'highway', points: '0,310 396,767' },
    // Outer eastern roads
    { id: 'east-outer-1', kind: 'outer', points: '1024,162 986,254 912,412 878,582 866,767' },
    { id: 'east-outer-2', kind: 'outer', points: '912,412 794,368 770,432 894,494' },

    // Campus main entrance & south-west loop
    { id: 'gate-entry', kind: 'campus', points: '258,594 268,592 308,592 316,520 352,502' },
    { id: 'west-spine', kind: 'campus', points: '316,520 310,466 284,380 248,362 204,356 142,348' },
    { id: 'guest-house-rd', kind: 'campus', points: '284,380 248,382 242,444' },
    { id: 'mha-loop', kind: 'campus', points: '248,362 210,260 242,224 294,276 248,362' },
    { id: 'mhd-connector', kind: 'campus', points: '210,260 170,296' },

    // Central academic spine & northern bypass
    { id: 'acad-spine', kind: 'campus', points: '294,276 342,315 424,382 498,434 502,476' },
    { id: 'north-bypass', kind: 'campus', points: '342,315 415,268 512,300 602,345 668,376' },
    { id: 'ab1-ab3-link', kind: 'campus', points: '342,315 376,342' },
    { id: 'ab3-ab4-link', kind: 'campus', points: '424,382 465,315' },
    { id: 'ab4-ab2-link', kind: 'campus', points: '498,434 544,342' },
    { id: 'ab2-lh-spine', kind: 'campus', points: '584,342 544,435 502,476' },
    { id: 'lh-cross', kind: 'campus', points: '544,435 620,470' },
    { id: 'lh-north', kind: 'campus', points: '574,372 660,412' },

    // MH F corridor & E-block Path
    { id: 'mhf-road', kind: 'campus', points: '584,342 648,366 710,214 726,138' },
    { id: 'e-block-path', kind: 'path', points: '712,206 845,262' },

    // South campus: Gazebo, Library, Admin, Delta, MG Auditorium
    { id: 'gazebo-road', kind: 'campus', points: '352,502 425,506 502,476' },
    { id: 'lib-west', kind: 'campus', points: '316,520 308,592 332,654 395,650' },
    { id: 'lib-east', kind: 'campus', points: '395,506 395,650 382,704' },
    { id: 'delta-loop', kind: 'campus', points: '425,506 442,566 424,622 405,668 395,650' },
    { id: 'health-road', kind: 'campus', points: '442,566 508,570 548,540 502,476' },
    { id: 'auditorium-loop', kind: 'campus', points: '405,668 422,645 475,662 452,702 405,668' },
  ],

  roundabouts: [
    { cx: 268, cy: 592, r: 10 },
    { cx: 352, cy: 502, r: 9 },
    { cx: 502, cy: 476, r: 7 },
  ],

  buildings: [
    // Academic & central blocks (ember)
    {
      id: 'AB1',
      kind: 'academic',
      points: '281,301 313,295 345,325 341,364 356,379 351,387 327,366 299,376 274,365 265,345 277,332 272,312',
    },
    {
      id: 'AB3',
      kind: 'academic',
      points: '420,285 456,309 414,377 371,346',
    },
    {
      id: 'AB4',
      kind: 'academic',
      points: '495,345 531,367 486,448 427,410 441,385 467,382',
    },
    {
      id: 'AB2',
      kind: 'academic',
      points: '558,371 576,382 546,454 524,446',
    },
    {
      id: 'Library',
      kind: 'academic',
      points: '337,538 370,540 367,571 335,567',
    },
    {
      id: 'Admin Block',
      kind: 'academic',
      points: '333,572 367,575 362,606 329,603',
    },
    {
      id: 'Delta Block',
      kind: 'academic',
      points: '497,537 530,539 528,559 497,556',
    },
    {
      id: 'MG Auditorium',
      kind: 'academic',
      points: '427,649 463,658 465,678 457,694 421,679 417,659',
    },
    {
      id: 'Health Centre',
      kind: 'academic',
      points: '542,511 560,518 576,530 571,538 553,531 538,522',
    },

    // Hostels & Lecture Halls (sun)
    {
      id: 'MH E',
      kind: 'hostel',
      points: '150,299 169,296 184,316 179,348 160,352 144,346',
    },
    {
      id: 'MH D',
      kind: 'hostel',
      points: '184,319 223,310 223,354 203,360 182,347',
    },
    {
      id: 'MH A',
      kind: 'hostel',
      points: '240,234 271,255 280,282 258,315 252,315 208,267 211,257',
    },
    {
      id: 'MH F',
      kind: 'hostel',
      points: '726,107 751,116 735,169 708,162 720,113',
    },
    {
      id: 'LH C',
      kind: 'hostel',
      points: '628,370 672,387 672,396 644,445 600,418',
    },
    {
      id: 'LH B',
      kind: 'hostel',
      points: '593,444 637,463 614,512 570,490',
    },

    // Support facilities (charcoal)
    {
      id: 'Sigma Block',
      kind: 'facility',
      points: '299,261 323,259 329,276 302,275',
    },
    {
      id: 'STP',
      kind: 'facility',
      points: '488,287 506,292 503,303 485,298',
    },
    {
      id: 'Guest House',
      kind: 'facility',
      points: '228,430 248,432 246,444 226,442',
    },
    {
      id: 'Transport Office',
      kind: 'facility',
      points: '358,698 378,704 374,715 354,709',
    },
  ],

  labels: [
    // Inside buildings
    { id: 'l-ab1', text: 'AB1', x: 306, y: 342, size: 12, tone: 'light', bold: true },
    { id: 'l-ab3', text: 'AB3', x: 414, y: 332, size: 12, tone: 'light', bold: true },
    { id: 'l-ab4', text: 'AB4', x: 482, y: 398, size: 12, tone: 'light', bold: true },
    { id: 'l-ab2', text: 'AB2', x: 550, y: 414, size: 9, tone: 'light', bold: true },

    { id: 'l-mha', text: 'MH A', x: 244, y: 274, size: 11, tone: 'dark', bold: true },
    { id: 'l-mhe', text: 'MH E', x: 163, y: 329, size: 10, tone: 'dark', bold: true },
    { id: 'l-mhd', text: 'MH D', x: 204, y: 339, size: 10, tone: 'dark', bold: true },
    { id: 'l-mhf', text: 'MH F', x: 729, y: 141, size: 11, tone: 'dark', bold: true },
    { id: 'l-lhc', text: 'LH C', x: 636, y: 408, size: 11, tone: 'dark', bold: true },
    { id: 'l-lhb', text: 'LH B', x: 604, y: 480, size: 11, tone: 'dark', bold: true },

    // Named landmarks (positioned cleanly off roads)
    { id: 'l-sigma', text: 'Sigma Block', x: 318, y: 248, size: 10, tone: 'dark' },
    { id: 'l-northsq', text: 'North Square', x: 358, y: 274, size: 9, tone: 'dark' },
    { id: 'l-stp', text: 'STP', x: 498, y: 279, size: 10, tone: 'dark' },
    { id: 'l-guest', text: 'Guest House', x: 214, y: 420, size: 9, tone: 'dark' },
    { id: 'l-gazebo', text: 'Gazebo', x: 416, y: 486, size: 10, tone: 'dark', bold: true },
    { id: 'l-amul', text: 'Amul Stall', x: 536, y: 486, size: 9, tone: 'dark' },
    { id: 'l-health', text: 'Health Centre', x: 564, y: 506, size: 9, tone: 'dark' },
    { id: 'l-delta', text: 'Delta Block', x: 514, y: 527, size: 9, tone: 'dark' },
    { id: 'l-jarvinia', text: 'Jarvinia Tea Kadai', x: 458, y: 554, size: 8, tone: 'dark' },
    { id: 'l-lib', text: 'Library', x: 352, y: 528, size: 10, tone: 'dark', bold: true },
    { id: 'l-admin', text: 'Admin Block', x: 348, y: 615, size: 9, tone: 'dark', bold: true },
    { id: 'l-mg', text: 'MG Auditorium', x: 445, y: 713, size: 9, tone: 'dark', bold: true },
    { id: 'l-transport', text: 'Transport Office', x: 318, y: 724, size: 9, tone: 'dark' },
    { id: 'l-epath', text: 'E block Path', x: 775, y: 218, size: 9, tone: 'muted' },
  ],
};
