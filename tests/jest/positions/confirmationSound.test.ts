import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { createAudioPlayer } from "expo-audio";
import { playConfirmation } from "../../../src/mobile/positions/confirmation-sound";

type StatusListener = (status: { didJustFinish: boolean }) => void;

const player = {
  listener: undefined as StatusListener | undefined,
  subscription: { remove: jest.fn() },
  play: jest.fn(),
  remove: jest.fn(),
  addListener: jest.fn((_event: string, listener: StatusListener) => {
    player.listener = listener;
    return player.subscription;
  }),
};

// Jest turns every asset into the number 1, so each sound gets its name
jest.mock(
  "../../../src/mobile/assets/sounds/check_in.m4a",
  () => "check_in.m4a",
);
jest.mock(
  "../../../src/mobile/assets/sounds/check_out.mp3",
  () => "check_out.mp3",
);

// expo-audio is mocked in setup.ts; here it hands out this one player
const create = jest.mocked(createAudioPlayer);

beforeEach(() => {
  player.listener = undefined;
  create.mockReturnValue(player as unknown as ReturnType<typeof create>);
});

// MET-A-033: the steward hears that a check-in or check-out went through
describe("playConfirmation", () => {
  it("plays a different sound for check-in and check-out", () => {
    playConfirmation("checkIn");
    playConfirmation("checkOut");

    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][0]).toBe("check_in.m4a");
    expect(create.mock.calls[1][0]).toBe("check_out.mp3");
    expect(player.play).toHaveBeenCalledTimes(2);
  });

  it("releases the player once the sound has finished", () => {
    playConfirmation("checkIn");

    player.listener?.({ didJustFinish: false });
    expect(player.remove).not.toHaveBeenCalled();

    player.listener?.({ didJustFinish: true });
    expect(player.subscription.remove).toHaveBeenCalledTimes(1);
    expect(player.remove).toHaveBeenCalledTimes(1);
  });

  it("logs a sound that cannot play instead of throwing", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    create.mockImplementationOnce(() => {
      throw new Error("no audio");
    });

    expect(() => playConfirmation("checkOut")).not.toThrow();
    expect(warn).toHaveBeenCalledWith(
      "Confirmation sound failed:",
      expect.any(Error),
    );
    warn.mockRestore();
  });
});
