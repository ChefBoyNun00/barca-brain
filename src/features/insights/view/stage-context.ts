"use client";

import { createContext, useContext } from "react";

type SceneState = {
  /** True from the moment this screen comes into view until it has fully left. */
  on: boolean;
  /** Which of the screen's photos is behind it, and how to change it. */
  photo: number;
  pickPhoto: (index: number) => void;
};

export const SceneContext = createContext<SceneState>({ on: false, photo: 0, pickPhoto: () => {} });

export const useScene = () => useContext(SceneContext);
