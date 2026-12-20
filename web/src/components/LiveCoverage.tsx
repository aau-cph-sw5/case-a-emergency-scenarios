import { useCallback } from "react";
import { Text, View } from "react-native";
import { text } from "../../../shared/Theme";
import ScenarioStationList from "../../../shared/components/stationView";
import { useLiveData } from "../data/liveData";
import { useScenario } from "../data/useScenario";
import { logError } from "../get-json";
import { putStaffing } from "../staffing";

// The station coverage of the active scenario (MET-A-011, #184). It reads
// only from the data layer, which loads again on "activations-changed" and on
// reconnect, so a new position report updates the list without a refresh.
// With a token, each station row has the operator's plus and minus buttons
// for its required staffing (#541); the new number arrives the same way.
export function LiveCoverage({ token }: { token?: string } = {}) {
  const {
    activations,
    isConnected,
    isLoading,
    error: liveError,
  } = useLiveData();
  // The newest activation, as the dashboard showed before.
  const active = activations.at(-1) ?? null;
  const { scenario, error } = useScenario(active?.scenarioId ?? null);
  const activationId = active?.activationId;
  const changeStaffing = useCallback(
    async (station: string, required: number) => {
      if (token === undefined || activationId === undefined) return;
      try {
        await putStaffing(token, activationId, station, required);
      } catch (e) {
        logError(e);
        throw e;
      }
    },
    [token, activationId],
  );

  if (isLoading) return <Text style={text.body}>Henter dækning…</Text>;
  // With nothing loaded yet, a failed load must not read as "nothing active".
  if (active === null && liveError !== null) {
    return (
      <Text role="alert" style={text.body}>
        Kunne ikke hente dækning: {liveError}
      </Text>
    );
  }
  if (active === null) {
    return <Text style={text.body}>Intet aktivt scenarie.</Text>;
  }
  if (error !== null) {
    return (
      <Text role="alert" style={text.body}>
        Kunne ikke hente scenariet: {error}
      </Text>
    );
  }
  if (scenario === null) return <Text style={text.body}>Henter scenarie…</Text>;

  return (
    <View>
      {/* The data layer keeps the last activations when a reload fails, so
          the cards can be out of date while the socket is still connected. */}
      {(!isConnected || liveError !== null) && (
        <Text role="alert" style={text.body}>
          {liveError !== null
            ? `Kunne ikke opdatere: ${liveError}. Informationen kan være forældet.`
            : "Forbindelsen er afbrudt. Informationen kan være forældet."}
        </Text>
      )}
      <ScenarioStationList
        scenario={scenario}
        activeDeployments={active}
        operatorLayout
        onChangeStaffing={token === undefined ? undefined : changeStaffing}
      />
    </View>
  );
}
