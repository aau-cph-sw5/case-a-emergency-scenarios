import Svg, { Path, Rect } from "react-native-svg";
import { steward } from "../../../shared/Theme";

// The padlock of a locked BEKRÆFT slide, also on a station nobody else can go
// to (#507), so a lock means the same everywhere in the app.
export function Padlock({
  size = 24,
  color = steward.black,
  testID,
}: {
  size?: number;
  color?: string;
  testID?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.2}
      testID={testID}
    >
      <Rect x={5} y={11} width={14} height={9} rx={2} />
      <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </Svg>
  );
}
