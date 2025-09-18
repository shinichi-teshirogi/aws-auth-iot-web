// src/App.tsx
import React from 'react';
import { Login } from './Login';
import { IotConnect } from './IotConnect';     // ← v3 版
import { IotConnect5 } from './IotConnect5';  // ← MQTT5 版

export default function App() {
  return (
    <>
      <Login />
      <hr />
      <IotConnect />   {/* 既存の v3（動作中） */}
      <hr />
      <IotConnect5 />  {/* 新規の MQTT5 */}
    </>
  );
}
