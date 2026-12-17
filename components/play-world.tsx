import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';

import { useAppTheme } from '@/context/ThemeContext';

export function PlayWorldClouds({
  cloudColor,
  style,
}: {
  cloudColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const fill = cloudColor ?? colors.art.cloud;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, style]}>
      <Svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMidYMid slice"
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFillObject}
      >
        <G fill={fill} fillOpacity={0.7}>
          <Circle cx={60} cy={130} r={58} />
          <Circle cx={122} cy={112} r={72} />
          <Circle cx={192} cy={136} r={54} />
          <Rect x={40} y={126} width={174} height={64} rx={32} />
          <Circle cx={1230} cy={165} r={50} />
          <Circle cx={1295} cy={142} r={68} />
          <Circle cx={1368} cy={166} r={56} />
          <Rect x={1205} y={158} width={195} height={58} rx={29} />
          <Circle cx={155} cy={340} r={38} />
          <Circle cx={205} cy={332} r={46} />
          <Circle cx={255} cy={346} r={34} />
        </G>
      </Svg>
    </View>
  );
}

export function PlayWorldHeroArt({
  cloudColor,
  style,
}: {
  cloudColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, styleId } = useAppTheme();
  const fill = cloudColor ?? colors.art.cloud;
  const isSofi = styleId === 'sofi';

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, style]}>
      <Svg
        viewBox="0 0 1440 520"
        preserveAspectRatio="xMidYMid slice"
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFillObject}
      >
        {/* Subtle architectural horizon arch */}
        <Path
          d="M 220 520 A 500 420 0 0 1 1220 520 Z"
          fill={colors.art.arch}
          fillOpacity={isSofi ? 0.45 : 0.75}
        />
        {/* Soft perimeter clouds */}
        <G fill={fill} fillOpacity={isSofi ? 0.35 : 0.85}>
          <Circle cx={88} cy={150} r={54} />
          <Circle cx={148} cy={132} r={66} />
          <Circle cx={214} cy={154} r={48} />
          <Rect x={64} y={148} width={174} height={54} rx={27} />
          <Circle cx={1230} cy={128} r={46} />
          <Circle cx={1288} cy={108} r={64} />
          <Circle cx={1356} cy={130} r={52} />
          <Rect x={1206} y={124} width={180} height={54} rx={27} />
        </G>
        {/* Orbital / editorial line accents */}
        {isSofi ? (
          <Ellipse
            cx={720}
            cy={290}
            rx={420}
            ry={150}
            fill="none"
            stroke={colors.art.tertiary}
            strokeOpacity={0.45}
            strokeWidth={1.5}
          />
        ) : null}
        {/* Left geometric column/silhouette */}
        <Path
          d="M 330 520 L 330 330 A 90 90 0 0 1 510 330 L 510 520 Z"
          fill={colors.art.primary}
          fillOpacity={isSofi ? 0.35 : 0.14}
        />
        {/* Right geometric node */}
        <Circle
          cx={1096}
          cy={340}
          r={58}
          fill={colors.art.secondary}
          fillOpacity={isSofi ? 0.25 : 0.45}
        />
        <Circle cx={1096} cy={340} r={18} fill={colors.art.primary} fillOpacity={0.6} />
      </Svg>
    </View>
  );
}

export function PlayWorldClosingArt({
  cloudColor,
  style,
}: {
  cloudColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, styleId } = useAppTheme();
  const fill = cloudColor ?? colors.art.cloud;
  const isSofi = styleId === 'sofi';

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, style]}>
      <Svg
        viewBox="0 0 1440 360"
        preserveAspectRatio="xMidYMid slice"
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFillObject}
      >
        <G fill={fill} fillOpacity={isSofi ? 0.2 : 0.12}>
          <Circle cx={120} cy={110} r={56} />
          <Circle cx={186} cy={92} r={72} />
          <Circle cx={256} cy={116} r={52} />
          <Rect x={96} y={108} width={184} height={60} rx={30} />
          <Circle cx={1190} cy={102} r={54} />
          <Circle cx={1258} cy={84} r={70} />
          <Circle cx={1330} cy={108} r={50} />
          <Rect x={1164} y={100} width={190} height={58} rx={29} />
        </G>
        <Circle cx={1112} cy={290} r={82} fill={colors.art.primary} fillOpacity={0.25} />
      </Svg>
    </View>
  );
}

export function PlayCardEmblem({
  variant,
  size = 76,
  bgColor,
  primaryColor,
  secondaryColor,
}: {
  variant: 'bell' | 'friends' | 'send';
  size?: number;
  bgColor?: string;
  primaryColor?: string;
  secondaryColor?: string;
}) {
  const { colors } = useAppTheme();
  const bg = bgColor ?? colors.surface;
  const primary = primaryColor ?? colors.accentSolid;
  const secondary = secondaryColor ?? colors.text;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg viewBox="0 0 96 96" width={size} height={size}>
        <Circle cx={48} cy={48} r={44} fill={bg} />
        {variant === 'bell' ? (
          <>
            <Path d="M 28 60 L 28 44 A 20 20 0 0 1 68 44 L 68 60 Z" fill={primary} />
            <Rect x={22} y={58} width={52} height={8} rx={4} fill={primary} />
            <Circle cx={48} cy={71} r={6} fill={secondary} />
          </>
        ) : variant === 'friends' ? (
          <>
            <Circle cx={36} cy={40} r={14} fill={primary} />
            <Circle cx={60} cy={44} r={14} fill={secondary} />
            <Path d="M 20 72 A 16 16 0 0 1 52 72 Z" fill={primary} />
            <Path d="M 44 74 A 16 16 0 0 1 76 74 Z" fill={secondary} />
          </>
        ) : (
          <>
            <Polygon points="22,48 74,26 58,72 44,54" fill={primary} />
            <Circle cx={28} cy={68} r={7} fill={secondary} />
          </>
        )}
      </Svg>
    </View>
  );
}
