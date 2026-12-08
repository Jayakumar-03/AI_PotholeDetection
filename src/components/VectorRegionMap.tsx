import Svg, { Circle, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import type { VectorMapData, VectorPolygon, VectorRoad } from '../maps/vitChennaiData';
import { palette } from '../theme';

interface Props {
  data: VectorMapData;
}

const POLY_FILL: Record<VectorPolygon['kind'], string> = {
  water: '#DDE4DF',
  park: '#D6DFC5',
  academic: palette.ember,
  hostel: palette.sun,
  facility: palette.charcoal,
};

const POLY_STROKE: Record<VectorPolygon['kind'], string> = {
  water: '#BFCAC4',
  park: '#A9B694',
  academic: palette.ink,
  hostel: palette.ink,
  facility: palette.ink,
};

const ROAD_STYLE: Record<VectorRoad['kind'], { stroke: string; width: number }> = {
  highway: { stroke: palette.charcoal, width: 3 },
  outer: { stroke: '#ACA084', width: 2.2 },
  campus: { stroke: '#2F2A21', width: 4.5 },
  path: { stroke: '#6E6655', width: 2 },
};

const LABEL_COLOR = {
  dark: palette.ink,
  light: palette.paper,
  muted: palette.charcoal,
} as const;

const GRID_X = [256, 512, 768];
const GRID_Y = [192, 384, 576];

/**
 * Pure vector campus map rendered in HELIOS Ivory / Ember / Ink styling.
 * Stays razor-sharp at any zoom level with zero raster noise or POI dots.
 */
export function VectorRegionMap({ data }: Props) {
  const { viewBoxWidth: w, viewBoxHeight: h } = data;

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}>
      {/* Warm ivory outer ground */}
      <Rect x={0} y={0} width={w} height={h} fill={palette.paper} />

      {/* Subtle HELIOS survey grid */}
      {GRID_X.map((x) => (
        <Line key={`gx-${x}`} x1={x} y1={0} x2={x} y2={h} stroke={palette.line} strokeWidth={1} opacity={0.65} />
      ))}
      {GRID_Y.map((y) => (
        <Line key={`gy-${y}`} x1={0} y1={y} x2={w} y2={y} stroke={palette.line} strokeWidth={1} opacity={0.65} />
      ))}

      {/* Water bodies */}
      {data.water.map((poly) => (
        <Polygon
          key={poly.id}
          points={poly.points}
          fill={POLY_FILL[poly.kind]}
          stroke={POLY_STROKE[poly.kind]}
          strokeWidth={1.2}
        />
      ))}

      {/* Campus boundary ground */}
      <Polygon
        points={data.campusBoundary}
        fill={palette.card}
        stroke={palette.ember}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />

      {/* Parks / grounds */}
      {data.parks.map((poly) => (
        <Polygon
          key={poly.id}
          points={poly.points}
          fill={POLY_FILL[poly.kind]}
          stroke={POLY_STROKE[poly.kind]}
          strokeWidth={1}
          strokeLinejoin="round"
        />
      ))}

      {/* Road network */}
      {data.roads.map((road) => {
        const st = ROAD_STYLE[road.kind];
        return (
          <Polyline
            key={road.id}
            points={road.points}
            fill="none"
            stroke={st.stroke}
            strokeWidth={st.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}

      {/* Roundabouts */}
      {data.roundabouts.map((rb, idx) => (
        <Circle
          key={`rb-${idx}`}
          cx={rb.cx}
          cy={rb.cy}
          r={rb.r}
          fill={palette.card}
          stroke="#2F2A21"
          strokeWidth={4}
        />
      ))}

      {/* Campus buildings */}
      {data.buildings.map((poly) => (
        <Polygon
          key={poly.id}
          points={poly.points}
          fill={POLY_FILL[poly.kind]}
          stroke={POLY_STROKE[poly.kind]}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      ))}

      {/* Crisp typography labels */}
      {data.labels.map((lbl) => (
        <SvgText
          key={lbl.id}
          x={lbl.x}
          y={lbl.y}
          fill={LABEL_COLOR[lbl.tone]}
          fontSize={lbl.size}
          fontWeight={lbl.bold ? '800' : '600'}
          textAnchor="middle"
          alignmentBaseline="middle">
          {lbl.text}
        </SvgText>
      ))}
    </Svg>
  );
}
