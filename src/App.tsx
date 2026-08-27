import React, { useState, useEffect, useRef } from 'react';
import { 
  Coordinates, 
  LocationPoint, 
  RouteData, 
  ChatMessage, 
  UsualRouteProfile, 
  TrafficIncident, 
  RouteComparisonResult,
  ConstrainedRouteData,
  SimulationState
} from './types/navigation';
import { parseRouteIntent } from './services/llmService';
import { searchLocation } from './services/geocodingService';
import { calculateConstrainedRoute } from './services/constrainedRoutingService';
import { getUsualRoutes, findMatchingUsualRoute } from './services/customRouteService';
import { getTrafficIncidents } from './services/trafficService';
import { compareRoutesWithIncidents } from './services/routeComparisonService';
import { driveSimulationService } from './services/driveSimulationService';
import { speak, isTtsMuted, toggleTtsMute, stopSpeaking } from './services/ttsService';
import { Header } from './components/Header';
import { MapView } from './components/MapView';
import { ChatPanel } from './components/ChatPanel';
import { RouteInfoCard } from './components/RouteInfoCard';
import { RouteComparisonCard } from './components/RouteComparisonCard';
import { NavigationHudOverlay } from './components/NavigationHudOverlay';
import { TrafficSimulatorModal } from './components/TrafficSimulatorModal';
import { UsualRoutesModal } from './components/UsualRoutesModal';
import './styles/index.css';
import './styles/components.css';

export const App: React.FC = () => {
  // 基本状態
  const [routeData, setRouteData] = useState<RouteData | null>(null);
  const [comparisonResult, setComparisonResult] = useState<RouteComparisonResult | null>(null);
  const [currentPosition, setCurrentPosition] = useState<Coordinates | null>({ lat: 35.681236, lng: 139.767125 }); // 東京駅
  const [isLocating, setIsLocating] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isLoading, setIsLoading] = useState(false);
  const [ttsMuted, setTtsMutedState] = useState(isTtsMuted());

  // Phase 4 走行シミュレーション状態
  const [simulationState, setSimulationState] = useState<SimulationState>({
    isActive: false,
    isPaused: false,
    speedMultiplier: 1,
    currentPosition: { lat: 35.681236, lng: 139.767125 },
    currentHeading: 0,
    currentStepIndex: 0,
    currentSpeedKmH: 0,
    distanceToNextStepMeters: 0,
    totalProgress: 0
  });

  // Phase 2 モーダル & 交通事象状態
  const [isUsualModalOpen, setIsUsualModalOpen] = useState(false);
  const [isTrafficModalOpen, setIsTrafficModalOpen] = useState(false);
  const [incidents, setIncidents] = useState<TrafficIncident[]>(getTrafficIncidents());

  // チャット初期メッセージ
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'assistant',
      text: 'こんにちは！CoNaviです。行きたい場所や「いつもの通勤ルート」を話しかけてください。「右折を避けて」「山手通り経由」「途中でコンビニに寄って」など細かい指定も可能です。',
      timestamp: new Date()
    }
  ]);

  // オンライン/オフライン監視
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // 走行シミュレーションのコールバック登録 (Phase 4)
  useEffect(() => {
    driveSimulationService.onUpdate((state) => {
      setSimulationState(state);
    });

    driveSimulationService.onStepApproach((step, dist) => {
      speak(`およそ100メートル先、${step.instruction}です`);
    });

    driveSimulationService.onFinish(() => {
      speak('目的地周辺に到着しました。ナビゲーションを終了します。');
      setMessages(prev => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          sender: 'assistant',
          text: '目的地周辺に到着しました。お疲れ様でした！',
          timestamp: new Date()
        }
      ]);
    });

    return () => {
      driveSimulationService.stop();
    };
  }, []);

  // 現在地取得（GPS）
  const handleLocateUser = () => {
    if (!navigator.geolocation) {
      alert('お使いの端末は位置情報の取得に対応していません。');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: Coordinates = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        };
        setCurrentPosition(coords);
        setIsLocating(false);

        setMessages(prev => [
          ...prev,
          {
            id: `sys-${Date.now()}`,
            sender: 'system',
            text: `現在地を更新しました（緯度: ${coords.lat.toFixed(4)}, 経度: ${coords.lng.toFixed(4)}）`,
            timestamp: new Date()
          }
        ]);
      },
      (err) => {
        console.warn('[CoNavi] Geolocation failed:', err);
        setIsLocating(false);
        alert('現在地を取得できませんでした。位置情報の許可設定をご確認ください。');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // 音声ミュート切り替え
  const handleToggleTts = () => {
    const nextMuted = toggleTtsMute();
    setTtsMutedState(nextMuted);
  };

  // 交通事象の変更ハンドラ
  const handleIncidentsChange = () => {
    const latestIncidents = getTrafficIncidents();
    setIncidents(latestIncidents);

    if (comparisonResult) {
      handleSearchUsualRoute(comparisonResult.usualProfile, false);
    }
  };

  // 「いつものルート」探索 & 比較処理
  const handleSearchUsualRoute = async (profile: UsualRouteProfile, notifyChat = true) => {
    setIsLoading(true);
    try {
      const result = await compareRoutesWithIncidents(profile);
      setComparisonResult(result);
      setRouteData(result.recommendedRouteData);

      if (notifyChat) {
        let chatText = '';
        if (result.activeIncidents.length > 0 && result.timeSavedSeconds > 0) {
          chatText = `いつもの「${profile.name}」を確認しました。${result.explanationText}`;
        } else {
          chatText = `いつもの「${profile.name}」を案内します。現在渋滞や事故はなく順調です（所要時間: 約${result.usualRouteNormalData.formattedDuration}）。`;
        }

        speak(chatText);

        setMessages(prev => [
          ...prev,
          {
            id: `asst-${Date.now()}`,
            sender: 'assistant',
            text: chatText,
            timestamp: new Date(),
            relatedComparison: result
          }
        ]);
      }
    } catch (e: any) {
      console.error('[CoNavi] Error comparing usual routes:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // 比較パネルでのルート切り替え
  const handleSelectRouteOption = (type: 'recommended' | 'usual') => {
    if (!comparisonResult) return;
    const updated: RouteComparisonResult = {
      ...comparisonResult,
      selectedRouteType: type
    };
    setComparisonResult(updated);
    setRouteData(type === 'recommended' ? comparisonResult.recommendedRouteData : comparisonResult.usualRouteData);

    const msg = type === 'recommended' 
      ? `AI推奨の迂回ルートを選択しました（約${Math.round(comparisonResult.timeSavedSeconds / 60)}分短縮）。`
      : `いつもの道（渋滞中）を選択しました。`;

    speak(msg);

    setMessages(prev => [
      ...prev,
      {
        id: `sys-${Date.now()}`,
        sender: 'system',
        text: msg,
        timestamp: new Date()
      }
    ]);
  };

  // 走行シミュレーション開始ハンドラ (Phase 4)
  const handleStartNavigation = (targetRoute?: RouteData) => {
    const route = targetRoute || (comparisonResult ? (comparisonResult.selectedRouteType === 'recommended' ? comparisonResult.recommendedRouteData : comparisonResult.usualRouteData) : routeData);
    if (!route) return;

    speak('案内を開始します。実際の走行に合わせて音声とHUDでご案内します。');
    driveSimulationService.start(route, 1);

    setMessages(prev => [
      ...prev,
      {
        id: `nav-${Date.now()}`,
        sender: 'assistant',
        text: 'ナビゲーションを開始しました。車載HUD画面でターンバイターン走行デモを実行中です。',
        timestamp: new Date()
      }
    ]);
  };

  // 走行シミュレーション停止ハンドラ
  const handleStopNavigation = () => {
    driveSimulationService.stop();
    stopSpeaking();
    setMessages(prev => [
      ...prev,
      {
        id: `stop-${Date.now()}`,
        sender: 'system',
        text: '案内を終了しました。',
        timestamp: new Date()
      }
    ]);
  };

  // メッセージ送信 & ルート探索ハンドラ
  const handleSendMessage = async (text: string) => {
    const userMsgId = `user-${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      sender: 'user',
      text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const parsed = await parseRouteIntent(text, '現在地');

      // 「なぜこのルートなのか？」の質問意図 (why_route)
      if (parsed.intent === 'why_route') {
        let answer = '';
        if (comparisonResult) {
          answer = `【ルート選択の理由】\n${comparisonResult.explanationText}`;
        } else if (routeData) {
          const badgesText = routeData.appliedBadges && routeData.appliedBadges.length > 0 
            ? `（適用条件: ${routeData.appliedBadges.join(', ')}）`
            : '';
          answer = `現在の${routeData.summary}は、現在の交通状況および指定条件${badgesText}における最適ドライブルート（所要時間: 約${routeData.formattedDuration}）です。`;
        } else {
          answer = '現在設定されているルートはありません。まずは行きたい場所を話しかけてください。';
        }

        speak(answer);
        setMessages(prev => [
          ...prev,
          {
            id: `asst-${Date.now()}`,
            sender: 'assistant',
            text: answer,
            timestamp: new Date()
          }
        ]);
        return;
      }

      // 「いつものルート」指定 (usual_route)
      if (parsed.intent === 'usual_route') {
        const usualRoutes = getUsualRoutes();
        const target = parsed.targetUsualRouteId 
          ? usualRoutes.find(r => r.id === parsed.targetUsualRouteId)
          : usualRoutes[0];

        if (target) {
          await handleSearchUsualRoute(target, true);
          return;
        }
      }

      // 地名から「いつものルート」との一致を自動チェック
      const originName = parsed.origin || '現在地';
      const destName = parsed.destination || (routeData ? routeData.destination.name : '');
      const waypointNames = parsed.waypoints || [];
      const constraints = parsed.constraints || {};

      const hasConstraints = Object.keys(constraints).some(k => (constraints as any)[k]);

      if (!hasConstraints && destName) {
        const matchedUsual = findMatchingUsualRoute(originName, destName);
        if (matchedUsual && waypointNames.length === 0) {
          await handleSearchUsualRoute(matchedUsual, true);
          return;
        }
      }

      if (!destName) {
        throw new Error('目的地を特定できませんでした。もう一度場所を指定してください。');
      }

      // 制約付きルート探索
      setComparisonResult(null);

      const originPoint = await searchLocation(originName, currentPosition || undefined);
      const destPoint = await searchLocation(destName, currentPosition || undefined);

      if (!originPoint) {
        throw new Error(`出発地「${originName}」の位置が見つかりませんでした。`);
      }
      if (!destPoint) {
        throw new Error(`目的地「${destName}」の位置が見つかりませんでした。`);
      }

      const waypointPoints: LocationPoint[] = [];
      for (const wpName of waypointNames) {
        const wpPoint = await searchLocation(wpName, currentPosition || undefined);
        if (wpPoint) {
          waypointPoints.push(wpPoint);
        }
      }

      const route: ConstrainedRouteData = await calculateConstrainedRoute(
        originPoint, 
        destPoint, 
        waypointPoints, 
        constraints
      );
      setRouteData(route);

      let assistantText = `${originPoint.name}から${destPoint.name}へのルートを案内します。`;
      if (route.appliedBadges && route.appliedBadges.length > 0) {
        assistantText += `\n【適用された条件】: ${route.appliedBadges.join(' / ')}`;
      }
      assistantText += `\n所要時間は約${route.formattedDuration}（距離: ${route.formattedDistance}）です。`;

      speak(assistantText);

      setMessages(prev => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: assistantText,
          timestamp: new Date(),
          relatedRoute: route
        }
      ]);
    } catch (error: any) {
      console.error('[CoNavi] Route search error:', error);
      const errText = `申し訳ありません。${error.message || 'ルートの探索中にエラーが発生しました。'}`;
      speak(errText);
      setMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: errText,
          timestamp: new Date(),
          status: 'error'
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const hasActiveIncidents = incidents.some(i => i.isActive);
  const activeRoute = comparisonResult 
    ? (comparisonResult.selectedRouteType === 'recommended' ? comparisonResult.recommendedRouteData : comparisonResult.usualRouteData) 
    : routeData;

  return (
    <div className="conavi-app" style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      {/* HUD Header */}
      <Header 
        onLocateUser={handleLocateUser}
        isLocating={isLocating}
        isOnline={isOnline}
        onOpenUsualRoutes={() => setIsUsualModalOpen(true)}
        onOpenTrafficSimulator={() => setIsTrafficModalOpen(true)}
        hasActiveIncidents={hasActiveIncidents}
        isTtsMuted={ttsMuted}
        onToggleTtsMute={handleToggleTts}
      />

      {/* Phase 4: Fullscreen HUD Overlay during Navigation Simulation */}
      {simulationState.isActive && activeRoute && (
        <NavigationHudOverlay 
          routeData={activeRoute}
          simulationState={simulationState}
          onPause={() => driveSimulationService.pause()}
          onResume={() => driveSimulationService.resume()}
          onSetSpeed={(s) => driveSimulationService.setSpeedMultiplier(s)}
          onStop={handleStopNavigation}
        />
      )}

      {/* Fullscreen Map (Dual Routes / POI Pins / Incidents / Simulation Car Follow) */}
      <MapView 
        routeData={routeData}
        comparisonResult={comparisonResult}
        currentPosition={currentPosition}
        incidents={incidents}
        simulationState={simulationState}
      />

      {/* Floating Route Comparison Card (Phase 2 - 静止時のみ表示) */}
      {!simulationState.isActive && comparisonResult && (
        <RouteComparisonCard 
          comparison={comparisonResult}
          onSelectRoute={handleSelectRouteOption}
          onClose={() => setComparisonResult(null)}
          onStartNavigation={() => handleStartNavigation()}
        />
      )}

      {/* Floating Single / Constrained Route Info Card (Phase 1 & Phase 3 - 静止時のみ表示) */}
      {!simulationState.isActive && !comparisonResult && routeData && (
        <RouteInfoCard 
          routeData={routeData}
          onClose={() => setRouteData(null)}
          onStartNavigation={() => handleStartNavigation()}
        />
      )}

      {/* Floating Chat Panel with Quick Constraint Chips */}
      {!simulationState.isActive && (
        <ChatPanel 
          messages={messages}
          isLoading={isLoading}
          onSendMessage={handleSendMessage}
          onSelectSuggestion={(suggestion) => handleSendMessage(suggestion)}
        />
      )}

      {/* Modals (Phase 2) */}
      <TrafficSimulatorModal 
        isOpen={isTrafficModalOpen}
        onClose={() => setIsTrafficModalOpen(false)}
        onIncidentsChange={handleIncidentsChange}
      />

      <UsualRoutesModal 
        isOpen={isUsualModalOpen}
        onClose={() => setIsUsualModalOpen(false)}
        onSelectRoute={(profile) => handleSearchUsualRoute(profile, true)}
      />
    </div>
  );
};
