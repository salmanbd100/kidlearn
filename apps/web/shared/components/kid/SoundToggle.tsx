"use client";

import { DEFAULT_NAMESPACE } from "@kidlearn/i18n";
import { Music, VolumeX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAudio } from "@/shared/components/AudioProvider";
import { IconControl } from "./IconControl";

/** Silences narration and effects alike. A note, not a speaker: the speaker already means "read this to me". */
export function SoundToggle() {
  const { t } = useTranslation(DEFAULT_NAMESPACE);
  const { muted, setMuted } = useAudio();
  const Icon = muted ? VolumeX : Music;

  return (
    <IconControl
      label={t(muted ? "audio.unmute" : "audio.mute")}
      tone="quiet"
      onPress={() => setMuted(!muted)}
    >
      <Icon aria-hidden="true" className="size-7" />
    </IconControl>
  );
}
