import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { FinishScreen } from "./FinishScreen";

describe("FinishScreen", () => {
  beforeEach(() => {
    resetI18nForTests();
  });

  it("writes the reward in Bangla digits for a Bangla child", () => {
    render(
      <Providers locale="bn">
        <FinishScreen
          moral={null}
          moralAudioUrl={null}
          completion={{
            granted: { stars: 1, coins: 5 },
            newBadges: [],
            newCharacters: [],
          }}
          onReadAgain={() => {}}
          onMoreStories={() => {}}
        />
      </Providers>,
    );

    expect(screen.getByTestId("story-reward")).toHaveTextContent("১৫");
  });
});
