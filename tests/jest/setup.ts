import { configure } from "@testing-library/react-native";

// CI starts without Jest's transform cache, so the first render of a screen
// compiles its modules on the fly and can take well over a second. The
// default 1 s wait for findBy* and waitFor made those tests fail on CI only.
configure({ asyncUtilTimeout: 5000 });

// expo-audio needs the phone's native module, which Jest lacks. Screens that
// play a confirmation sound get a player that does nothing (MET-A-033).
jest.mock("expo-audio", () => ({
  createAudioPlayer: jest.fn(() => ({
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    play: jest.fn(),
    remove: jest.fn(),
  })),
}));
