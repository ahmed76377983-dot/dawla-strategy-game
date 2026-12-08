/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Globe, Landmark, Shield, Users, TrendingUp, Zap, Factory, Coins,
  Scale, GraduationCap, Building2, Atom, Play, Menu, ArrowRight,
  Award, Heart, AlertTriangle, CheckCircle2, RefreshCw, X, Send,
  Briefcase, DollarSign, Store, Sword, MessageSquare, Flag, ChevronLeft
} from 'lucide-react';
import { Country, GameState, Ministry, RandomEvent, LogMessage } from './types';
import { INITIAL_COUNTRIES, INITIAL_MINISTRIES, SAMPLE_EVENTS } from './data/gameData';

const SAVE_KEY = 'dawla_game_save_v1';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Dawla Game Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full bg-[#0b1329] text-white flex flex-col items-center justify-center p-6 text-center select-none">
          <div className="text-5xl mb-4">⚠️</div>
          <h2 className="text-2xl font-black text-amber-400 mb-2">حدث خطأ غير متوقع في اللعبة</h2>
          <p className="text-sm text-slate-300 mb-6 max-w-md">{this.state.error?.message || 'خطأ غير معروف في النظام.'}</p>
          <button
            onClick={() => {
              localStorage.removeItem(SAVE_KEY);
              window.location.reload();
            }}
            className="px-6 py-3 rounded-xl font-bold gold-gradient text-slate-950 shadow-lg hover:opacity-95"
          >
            إعادة تعيين وبدء لعبة جديدة 🔄
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AppWrapper() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

function App() {
  const [gameState, setGameState] = useState<GameState | null>(() => {
    const saved = localStorage.getItem(SAVE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.playerCountryId && parsed.countries) {
          return parsed;
        }
      } catch (e) {
        console.error('Failed to load save', e);
      }
    }
    return null;
  });

  const [selectedStartCountry, setSelectedStartCountry] = useState<string>('egypt');
  const [activeTab, setActiveTab] = useState<'map' | 'ministries' | 'diplomacy' | 'army' | 'budget' | 'menu'>('map');
  const [selectedCountryId, setSelectedCountryId] = useState<string | null>(null);
  const [tradeResource, setTradeResource] = useState<'food' | 'energy' | 'industry'>('food');
  const [tradeAmount, setTradeAmount] = useState<number>(100);
  const [chatMessage, setChatMessage] = useState<string>('');
  const [chatHistory, setChatHistory] = useState<{ sender: string; text: string }[]>([]);

  // Autosave
  useEffect(() => {
    if (gameState && !gameState.gameOver?.isOver) {
      localStorage.setItem(SAVE_KEY, JSON.stringify(gameState));
    }
  }, [gameState]);

  const startNewGame = (countryId: string) => {
    const newCountries = JSON.parse(JSON.stringify(INITIAL_COUNTRIES));
    const newMinistries = JSON.parse(JSON.stringify(INITIAL_MINISTRIES));
    const player = newCountries[countryId];

    const initialLogs: LogMessage[] = [
      {
        id: '1',
        date: '01.01.2026',
        text: `تولى الرئيس مقاليد الحكم في ${player.name}. تبدأ مسيرة بناء الدولة والازدهار.`,
        type: 'success',
      },
    ];

    const initial: GameState = {
      playerCountryId: countryId,
      date: { month: 1, year: 2026 },
      orderPoints: 3,
      maxOrderPoints: 3,
      vipLevel: 1,
      vipProgress: 15,
      countries: newCountries,
      ministries: newMinistries,
      logs: initialLogs,
      activeScreen: 'map',
      selectedCountryId: null,
      pendingEvent: null,
      monthReport: null,
      showMonthlyReportModal: false,
      gameOver: null,
    };

    setGameState(initial);
    localStorage.setItem(SAVE_KEY, JSON.stringify(initial));
  };

  const resetGame = () => {
    localStorage.removeItem(SAVE_KEY);
    setGameState(null);
  };

  // Helper icon renderer for ministries
  const getMinistryIcon = (iconName: string) => {
    switch (iconName) {
      case 'Store': return <Store className="w-6 h-6 text-amber-600" />;
      case 'Factory': return <Factory className="w-6 h-6 text-amber-600" />;
      case 'Coins': return <Coins className="w-6 h-6 text-amber-600" />;
      case 'Landmark': return <Landmark className="w-6 h-6 text-amber-600" />;
      case 'Scale': return <Scale className="w-6 h-6 text-amber-600" />;
      case 'GraduationCap': return <GraduationCap className="w-6 h-6 text-amber-600" />;
      case 'Building2': return <Building2 className="w-6 h-6 text-amber-600" />;
      case 'Atom': return <Atom className="w-6 h-6 text-amber-600" />;
      default: return <Briefcase className="w-6 h-6 text-amber-600" />;
    }
  };

  // End of month / Turn processing
  const handleNextTurn = () => {
    if (!gameState) return;

    let { month, year } = gameState.date;
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }

    const countries = { ...gameState.countries };
    const player = countries[gameState.playerCountryId];

    // Calculate income & expenses based on ministries & stats
    const tradeLvl = gameState.ministries.trade.level;
    const prodLvl = gameState.ministries.production.level;
    const taxLvl = gameState.ministries.taxes.level;

    const baseIncome = taxLvl * 800 + tradeLvl * 500 + Math.floor(player.industry * 1.5);
    const armyUpkeep = Math.floor(player.army * 0.005);
    const expenses = armyUpkeep + 1200;

    const netBudget = baseIncome - expenses;
    const foodChange = prodLvl * 50 - Math.floor(player.population * 1.2);
    const energyChange = prodLvl * 80 - 200;
    const industryChange = prodLvl * 60 - 150;
    const armyChange = 0;
    const popularityChange = netBudget >= 0 ? 1 : -2;

    player.budget += netBudget;
    player.food = Math.max(0, player.food + foodChange);
    player.energy = Math.max(0, player.energy + energyChange);
    player.industry = Math.max(0, player.industry + industryChange);
    player.popularity = Math.min(100, Math.max(0, player.popularity + popularityChange));

    // Check game over conditions
    let gameOver = null;
    if (player.popularity <= 10) {
      gameOver = { isOver: true, reason: 'انقلاب شعبي عارم أطاح بالحكومة بسبب انهيار الشعبية!', victory: false };
    } else if (player.budget < 0) {
      gameOver = { isOver: true, reason: 'إفلاس وطني تام وعجز تام في سداد التزامات الدولة!', victory: false };
    } else if (year >= 2036) {
      gameOver = { isOver: true, reason: 'أتممت فترة رئاسية تاريخية بنجاح ووصلت بالبلاد لبر الأمان والازدهار!', victory: true };
    }

    // Pick random event
    const randomEvent = SAMPLE_EVENTS[Math.floor(Math.random() * SAMPLE_EVENTS.length)];

    const newLogs: LogMessage[] = [
      {
        id: Date.now().toString(),
        date: `${String(month).padStart(2, '0')}.${String(year).padStart(2, '0')}`,
        text: `تقرير شهر ${month}/${year}: دخل الصافي ${netBudget > 0 ? '+' : ''}${netBudget} مليون. الشعبية ${player.popularity}%.`,
        type: netBudget >= 0 ? 'success' : 'warning',
      },
      ...gameState.logs,
    ];

    setGameState({
      ...gameState,
      date: { month, year },
      orderPoints: gameState.maxOrderPoints,
      countries,
      logs: newLogs,
      pendingEvent: randomEvent,
      monthReport: {
        income: baseIncome,
        expenses,
        foodChange,
        energyChange,
        industryChange,
        armyChange,
        popularityChange,
      },
      showMonthlyReportModal: true,
      gameOver,
    });
  };

  // Action point handler
  const consumeOrderPoint = () => {
    if (!gameState) return false;
    if (gameState.orderPoints <= 0) {
      alert('لقد نفذت نقاط الأوامر لهذا الشهر! انتقل إلى الشهر التالي.');
      return false;
    }
    setGameState({
      ...gameState,
      orderPoints: gameState.orderPoints - 1,
    });
    return true;
  };

  // Diplomacy actions
  const doDiplomacyAction = (actionType: 'embassy' | 'nonAggression' | 'alliance' | 'embargo' | 'war') => {
    if (!gameState || !selectedCountryId) return;
    if (!consumeOrderPoint()) return;

    const countries = { ...gameState.countries };
    const target = countries[selectedCountryId];
    const player = countries[gameState.playerCountryId];

    let logText = '';
    if (actionType === 'embassy') {
      target.hasEmbassy = true;
      target.relations = { ...target.relations, [player.id]: (target.relations[player.id] || 50) + 10 };
      logText = `تم تأسيس سفارة متبادلة مع ${target.name}. تحسنت العلاقات الدبلوماسية.`;
    } else if (actionType === 'nonAggression') {
      target.hasNonAggression = true;
      target.relations = { ...target.relations, [player.id]: (target.relations[player.id] || 50) + 15 };
      logText = `تم توقيع معاهدة عدم اعتداء مع ${target.name}.`;
    } else if (actionType === 'alliance') {
      target.isAlliance = true;
      target.relations = { ...target.relations, [player.id]: 90 };
      player.popularity += 3;
      logText = `تحالف استراتيجي عسكري وتجاري تاريخي تم عقده مع ${target.name}!`;
    } else if (actionType === 'embargo') {
      target.isEmbargoed = true;
      target.relations = { ...target.relations, [player.id]: -50 };
      logText = `فرضت الحكومة حصاراً اقتصادياً شاملاً على ${target.name}.`;
    } else if (actionType === 'war') {
      target.atWarWith.push(player.id);
      player.popularity -= 5;
      const combatPowerPlayer = player.army * 0.6 + player.industry * 10;
      const combatPowerTarget = target.army * 0.6 + target.industry * 10;
      if (combatPowerPlayer >= combatPowerTarget) {
        player.budget += 2000;
        target.budget -= 3000;
        target.popularity -= 15;
        logText = `اندلعت الحرب مع ${target.name}! حقق الجيش الوطني انتصاراً مبظراً وأجبر الخصم على دفع تعويضات.`;
      } else {
        player.budget -= 1500;
        player.army -= Math.floor(player.army * 0.1);
        player.popularity -= 10;
        logText = `اندلعت الحرب مع ${target.name}! واجه الجيش تكاليف باهظة وتراجعاً مؤقتاً في الجبهة.`;
      }
    }

    setGameState({
      ...gameState,
      countries,
      logs: [{ id: Date.now().toString(), date: `${gameState.date.month}.${gameState.date.year}`, text: logText, type: actionType === 'war' ? 'danger' : 'success' }, ...gameState.logs],
    });
  };

  // Trade action
  const executeTrade = () => {
    if (!gameState || !selectedCountryId) return;
    if (!consumeOrderPoint()) return;

    const countries = { ...gameState.countries };
    const target = countries[selectedCountryId];
    const player = countries[gameState.playerCountryId];

    const cost = tradeAmount * 2;
    if (player.budget < cost) {
      alert('الميزانية غير كافية لإتمام صفقة التجارة!');
      return;
    }

    player.budget -= cost;
    if (tradeResource === 'food') player.food += tradeAmount;
    if (tradeResource === 'energy') player.energy += tradeAmount;
    if (tradeResource === 'industry') player.industry += tradeAmount;

    target.relations = { ...target.relations, [player.id]: (target.relations[player.id] || 50) + 5 };

    setGameState({
      ...gameState,
      countries,
      logs: [{ id: Date.now().toString(), date: `${gameState.date.month}.${gameState.date.year}`, text: `تم استيراد ${tradeAmount} وحدة ${tradeResource} من ${target.name} بقيمة ${cost} مليون.`, type: 'success' }, ...gameState.logs],
    });
    alert('تمت صفقة التجارة بنجاح!');
  };

  // Upgrade ministry
  const upgradeMinistry = (ministryId: string) => {
    if (!gameState) return;
    const ministry = gameState.ministries[ministryId];
    const player = gameState.countries[gameState.playerCountryId];

    if (player.budget < ministry.cost) {
      alert('الميزانية غير كافية لتطوير هذه الوزارة!');
      return;
    }

    player.budget -= ministry.cost;
    ministry.level += 1;
    ministry.cost = Math.floor(ministry.cost * 1.5);
    player.popularity += 2;

    setGameState({
      ...gameState,
      ministries: { ...gameState.ministries, [ministryId]: ministry },
      countries: { ...gameState.countries, [gameState.playerCountryId]: player },
      logs: [{ id: Date.now().toString(), date: `${gameState.date.month}.${gameState.date.year}`, text: `تم ترقية ${ministry.name} إلى المستوى ${ministry.level}.`, type: 'success' }, ...gameState.logs],
    });
  };

  // Handle event choice
  const handleEventChoice = (choiceIndex: number) => {
    if (!gameState || !gameState.pendingEvent) return;
    const event = gameState.pendingEvent;
    const choice = event.choices[choiceIndex];
    const player = gameState.countries[gameState.playerCountryId];

    if (choice.effect.budget) player.budget += choice.effect.budget;
    if (choice.effect.food) player.food += choice.effect.food;
    if (choice.effect.energy) player.energy += choice.effect.energy;
    if (choice.effect.industry) player.industry += choice.effect.industry;
    if (choice.effect.army) player.army += choice.effect.army;
    if (choice.effect.popularity) player.popularity = Math.min(100, Math.max(0, player.popularity + choice.effect.popularity));

    if (selectedCountryId && choice.effect.relationChange) {
      const target = gameState.countries[selectedCountryId];
      if (target) {
        target.relations[player.id] = (target.relations[player.id] || 50) + choice.effect.relationChange;
      }
    }

    setGameState({
      ...gameState,
      pendingEvent: null,
      showMonthlyReportModal: false,
      logs: [{ id: Date.now().toString(), date: `${gameState.date.month}.${gameState.date.year}`, text: `قرار سيادي بشأن "${event.title}": ${choice.response}`, type: 'success' }, ...gameState.logs],
    });
  };

  // If no game state, render Start Screen
  if (!gameState) {
    const selectedC = INITIAL_COUNTRIES[selectedStartCountry];
    const hasSave = localStorage.getItem(SAVE_KEY) !== null;

    return (
      <div className="w-screen h-screen bg-[#0b1329] text-white flex flex-col items-center justify-center p-4 relative overflow-hidden select-none">
        {/* Background decorative elements */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-[#0b1329] to-black opacity-90 z-0"></div>

        <div className="relative z-10 max-w-4xl w-full bg-slate-900/80 backdrop-blur-md rounded-2xl border-2 border-amber-500/60 p-8 shadow-2xl flex flex-col md:flex-row gap-8 items-center">
          <div className="flex-1 flex flex-col items-center text-center md:items-start md:text-right">
            <div className="flex items-center gap-3 mb-2">
              <Globe className="w-10 h-10 text-amber-400 animate-pulse" />
              <h1 className="text-5xl font-black text-amber-400 tracking-wider">دولة</h1>
            </div>
            <p className="text-xl font-bold text-slate-300 mb-4">Dawla - لعبة الرئيس الاستراتيجية الكبرى</p>
            <p className="text-sm text-slate-400 leading-relaxed mb-6">
              اختر دولتك، أدر الاقتصاد والجيش، أبرم المعاهدات، وتصدى للأزمات العالمية لتخليد اسمك في التاريخ كأعظم رؤساء العصر.
            </p>

            {hasSave && (
              <button
                onClick={() => {
                  const saved = localStorage.getItem(SAVE_KEY);
                  if (saved) setGameState(JSON.parse(saved));
                }}
                className="w-full py-3 mb-4 rounded-xl font-bold text-lg bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 shadow-lg text-white border border-emerald-400/50 transition transform hover:scale-[1.02]"
              >
                استئناف اللعبة المحفوظة 💾
              </button>
            )}

            <div className="w-full bg-slate-800/80 rounded-xl p-4 border border-amber-500/30 mb-6">
              <h3 className="text-amber-300 font-bold mb-2 flex items-center gap-2">
                <Flag className="w-5 h-5" /> الدولة المختارة: {selectedC.name}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                <div>العاصمة: {selectedC.capital}</div>
                <div>السكان: {selectedC.population} مليون</div>
                <div>الميزانية: ${selectedC.budget}M</div>
                <div>الجيش: {selectedC.army.toLocaleString()} جندي</div>
              </div>
            </div>

            <button
              onClick={() => startNewGame(selectedStartCountry)}
              className="w-full py-4 rounded-xl font-black text-xl gold-gradient text-slate-950 shadow-xl hover:opacity-95 transition transform hover:scale-[1.02]"
            >
              ابدأ الرئاسة الآن 👑
            </button>
          </div>

          {/* Country selection list */}
          <div className="w-full md:w-80 flex flex-col">
            <h3 className="text-amber-400 font-bold mb-3 text-right">اختر الدولة القائدة:</h3>
            <div className="flex flex-col gap-2 max-h-[360px] overflow-y-auto pl-1 pr-2">
              {Object.values(INITIAL_COUNTRIES).map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedStartCountry(c.id)}
                  className={`flex items-center justify-between p-3 rounded-xl border transition ${
                    selectedStartCountry === c.id
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-md'
                      : 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-6 rounded overflow-hidden shadow" dangerouslySetInnerHTML={{ __html: c.flagSvg }}></div>
                    <span className="font-bold">{c.name}</span>
                  </div>
                  <span className="text-xs text-slate-400">(${c.budget}M)</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const playerCountry = gameState.countries[gameState.playerCountryId];
  const selectedC = selectedCountryId ? gameState.countries[selectedCountryId] : null;

  return (
    <div className="w-screen h-screen bg-[#070d1d] text-white flex flex-col select-none overflow-hidden font-sans">
      {/* GAME OVER MODAL */}
      {gameState.gameOver?.isOver && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="max-w-md w-full bg-slate-900 border-2 border-amber-500 rounded-2xl p-6 text-center shadow-2xl">
            <div className="text-5xl mb-4">{gameState.gameOver.victory ? '🏆' : '⚠️'}</div>
            <h2 className={`text-2xl font-black mb-2 ${gameState.gameOver.victory ? 'text-amber-400' : 'text-red-500'}`}>
              {gameState.gameOver.victory ? 'نصر تاريخي عظيم!' : 'نهاية اللعبة (Game Over)'}
            </h2>
            <p className="text-slate-300 mb-6">{gameState.gameOver.reason}</p>
            <button
              onClick={resetGame}
              className="w-full py-3 rounded-xl font-bold gold-gradient text-slate-950 shadow-lg hover:opacity-95"
            >
              العودة للقائمة الرئيسية وتولى رئاسة جديدة
            </button>
          </div>
        </div>
      )}

      {/* MONTHLY REPORT & EVENT MODAL */}
      {gameState.showMonthlyReportModal && gameState.monthReport && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-xl w-full game-panel rounded-2xl p-6 border-2 border-amber-500 shadow-2xl flex flex-col gap-4">
            <div className="flex justify-between items-center border-b border-amber-600/30 pb-3">
              <h2 className="text-2xl font-black text-amber-900 flex items-center gap-2">
                <Award className="w-7 h-7 text-amber-700" /> تقرير شهر {gameState.date.month}.{gameState.date.year}
              </h2>
              <span className="text-xs bg-amber-200 text-amber-900 px-3 py-1 rounded-full font-bold">ملخص الخزينة</span>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm bg-white/60 p-4 rounded-xl border border-amber-300">
              <div className="flex justify-between">
                <span>الإيرادات الشهرية:</span>
                <span className="font-bold text-emerald-700">+{gameState.monthReport.income}M</span>
              </div>
              <div className="flex justify-between">
                <span>المصروفات والجيش:</span>
                <span className="font-bold text-red-700">-{gameState.monthReport.expenses}M</span>
              </div>
              <div className="flex justify-between">
                <span>تغير الغذاء:</span>
                <span className={`font-bold ${gameState.monthReport.foodChange >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                  {gameState.monthReport.foodChange >= 0 ? '+' : ''}{gameState.monthReport.foodChange}
                </span>
              </div>
              <div className="flex justify-between">
                <span>تغير الشعبية:</span>
                <span className={`font-bold ${gameState.monthReport.popularityChange >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                  {gameState.monthReport.popularityChange >= 0 ? '+' : ''}{gameState.monthReport.popularityChange}%
                </span>
              </div>
            </div>

            {gameState.pendingEvent && (
              <div className="bg-amber-100/80 p-4 rounded-xl border border-amber-500">
                <h3 className="font-black text-amber-900 text-lg mb-1 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" /> حدث عاجل: {gameState.pendingEvent.title}
                </h3>
                <p className="text-sm text-slate-700 mb-4">{gameState.pendingEvent.description}</p>
                <div className="flex flex-col gap-2">
                  {gameState.pendingEvent.choices.map((choice, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleEventChoice(idx)}
                      className="p-3 text-right bg-amber-600 text-white rounded-xl font-bold text-sm hover:bg-amber-700 shadow transition flex justify-between items-center"
                    >
                      <span>{choice.text}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!gameState.pendingEvent && (
              <button
                onClick={() => setGameState({ ...gameState, showMonthlyReportModal: false })}
                className="py-3 rounded-xl font-black gold-gradient text-slate-950 shadow hover:opacity-95"
              >
                متابعة الحكم 👑
              </button>
            )}
          </div>
        </div>
      )}

      {/* TOP CHROME BAR */}
      <header className="chrome-header h-16 px-4 flex items-center justify-between text-white shrink-0 relative z-20">
        {/* Left: Avatar & VIP */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-11 h-11 rounded-xl gold-gradient flex items-center justify-center text-slate-950 font-black text-lg shadow-lg">
              👑
            </div>
            <div className="absolute -bottom-1 -right-1 bg-blue-600 text-[10px] px-1.5 py-0.5 rounded-full font-bold border border-white">
              VIP {gameState.vipLevel}
            </div>
          </div>
          <div className="hidden sm:flex flex-col">
            <span className="text-xs text-amber-400 font-bold">{playerCountry.leader}</span>
            <div className="w-24 bg-slate-800 h-2 rounded-full overflow-hidden mt-1 border border-amber-500/40">
              <div className="gold-gradient h-full" style={{ width: `${gameState.vipProgress}%` }}></div>
            </div>
          </div>
        </div>

        {/* Center: Currency & Chips */}
        <div className="flex items-center gap-4 bg-slate-900/80 px-4 py-1.5 rounded-full border border-amber-500/50 shadow-inner">
          <div className="flex items-center gap-1.5" title="الميزانية">
            <Coins className="w-5 h-5 text-amber-400" />
            <span className="font-bold text-amber-300 text-sm" dir="ltr">${playerCountry.budget.toLocaleString()}M</span>
          </div>
          <div className="h-4 w-[1px] bg-slate-700"></div>
          <div className="flex items-center gap-1.5" title="الشعبية">
            <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
            <span className="font-bold text-rose-300 text-sm" dir="ltr">{playerCountry.popularity}%</span>
          </div>
          <div className="h-4 w-[1px] bg-slate-700"></div>
          <div className="flex items-center gap-1.5" title="نقاط الأوامر الشهرية">
            <Award className="w-5 h-5 text-yellow-400" />
            <span className="font-bold text-yellow-300 text-sm" dir="ltr">{gameState.orderPoints}/{gameState.maxOrderPoints} ⚡</span>
          </div>
        </div>

        {/* Right: Player Flag & Country */}
        <div className="flex items-center gap-3">
          <div className="flex flex-col text-left sm:text-right">
            <span className="text-base font-black text-amber-300">{playerCountry.name}</span>
            <span className="text-[11px] text-slate-300" dir="ltr">👥 {playerCountry.population}M | 🪖 {playerCountry.army.toLocaleString()}</span>
          </div>
          <div className="w-10 h-7 rounded overflow-hidden shadow border border-amber-400/50" dangerouslySetInnerHTML={{ __html: playerCountry.flagSvg }}></div>
        </div>
      </header>

      {/* NEWS TICKER BAR */}
      <div className="bg-slate-900/90 border-b border-amber-500/30 h-9 flex items-center px-4 overflow-hidden shrink-0 text-xs z-10">
        <div className="flex items-center gap-2 text-amber-400 font-bold shrink-0 pl-3 border-l border-slate-700">
          <span>شريط الأخبار:</span>
        </div>
        <div className="flex items-center gap-6 overflow-x-auto no-scrollbar whitespace-nowrap text-slate-300 px-4">
          <span className="flex items-center gap-1"><Store className="w-3.5 h-3.5 text-amber-400" /> الميزانية: ${playerCountry.budget}M</span>
          <span className="flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-yellow-400" /> الطاقة: {playerCountry.energy}</span>
          <span className="flex items-center gap-1"><Factory className="w-3.5 h-3.5 text-blue-400" /> الصناعة: {playerCountry.industry}</span>
          <span className="flex items-center gap-1"><Shield className="w-3.5 h-3.5 text-red-400" /> الجيش: {playerCountry.army.toLocaleString()}</span>
          <span className="text-amber-300">| آخر الأحداث: {gameState.logs[0]?.text || 'استقرار عام في كافة القطاعات السيادية.'}</span>
        </div>
      </div>

      {/* MAIN VIEWPORT AREA (16:9 LANDSCAPE OPTIMIZED) */}
      <div className="flex-1 relative overflow-hidden flex">
        {/* MAP VIEW */}
        {activeTab === 'map' && (
          <div className="w-full h-full bg-[#071328] relative overflow-hidden flex items-center justify-center">
            {/* SVG World Map Background & Terrain */}
            <svg className="w-full h-full block" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet">
              <defs>
                <radialGradient id="oceanGrad" cx="50%" cy="50%" r="70%">
                  <stop offset="0%" stopColor="#1e3a8a" />
                  <stop offset="100%" stopColor="#070d1d" />
                </radialGradient>
                <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#000" floodOpacity="0.8"/>
                </filter>
              </defs>
              {/* Ocean Background */}
              <rect width="1000" height="600" fill="url(#oceanGrad)" />

              {/* Sea Name Labels */}
              <text x="350" y="240" fill="#93c5fd" fillOpacity="0.45" fontSize="13" fontWeight="bold" fontFamily="Cairo">البحر المتوسط</text>
              <text x="565" y="420" fill="#93c5fd" fillOpacity="0.45" fontSize="13" fontWeight="bold" fontFamily="Cairo">البحر الأحمر</text>
              <text x="120" y="480" fill="#93c5fd" fillOpacity="0.45" fontSize="15" fontWeight="bold" fontFamily="Cairo">المحيط الأطلسي</text>
              <text x="820" y="180" fill="#93c5fd" fillOpacity="0.45" fontSize="15" fontWeight="bold" fontFamily="Cairo">المحيط الهادئ</text>
              <text x="700" y="480" fill="#93c5fd" fillOpacity="0.45" fontSize="14" fontWeight="bold" fontFamily="Cairo">المحيط الهندي</text>

              {/* Continent Relief Shading / Landmasses */}
              <g className="landmasses" opacity="0.9">
                {/* Americas */}
                <path d="M 100 130 Q 280 100 330 240 Q 390 380 280 500 Q 180 520 110 330 Z" fill="#14532d" stroke="#166534" strokeWidth="3" />
                {/* Europe & Africa */}
                <path d="M 370 140 Q 480 130 530 210 Q 590 320 490 510 Q 380 510 370 340 Z" fill="#15803d" stroke="#166534" strokeWidth="3" />
                {/* Asia & Australia */}
                <path d="M 550 90 Q 860 70 920 240 Q 900 500 740 530 Q 580 460 560 240 Z" fill="#166534" stroke="#15803d" strokeWidth="3" />
              </g>

              {/* Render Countries as interactive SVG nodes & polygons */}
              {Object.values(gameState.countries).map((c) => {
                const isSelected = selectedCountryId === c.id;
                const isPlayer = c.id === gameState.playerCountryId;
                return (
                  <g key={c.id} className="cursor-pointer group" onClick={() => setSelectedCountryId(c.id)}>
                    {/* Polygon or pin shape */}
                    <path
                      d={c.path}
                      fill={isPlayer ? '#eab308' : isSelected ? '#3b82f6' : c.color}
                      fillOpacity={isSelected ? 0.95 : 0.8}
                      stroke={isSelected ? '#ffffff' : isPlayer ? '#fef08a' : '#1e293b'}
                      strokeWidth={isSelected ? 3 : 2}
                      filter="url(#glow)"
                      className="transition-all duration-200 hover:brightness-125"
                    />
                    {/* Country Pin / Glow */}
                    <circle
                      cx={c.cx}
                      cy={c.cy}
                      r={isPlayer ? 10 : 7}
                      fill={isPlayer ? '#f59e0b' : '#38bdf8'}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    {/* Country Arabic Name with soft halo */}
                    <text
                      x={c.cx}
                      cy={c.cy - 16}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize={c.areaSize === 'large' ? 14 : c.areaSize === 'medium' ? 12 : 10}
                      fontWeight={isPlayer ? '900' : 'bold'}
                      filter="drop-shadow(0px 2px 4px rgba(0,0,0,0.9))"
                      className="pointer-events-none select-none font-sans"
                    >
                      {c.name} {isPlayer ? '⭐' : ''}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Selected Country Cream/Tan Info Card Popup */}
            {selectedC && (
              <div className="absolute left-6 bottom-20 z-30 w-96 game-panel rounded-2xl p-5 shadow-2xl border-2 border-amber-600 animate-slide-up">
                <div className="flex justify-between items-start mb-3 border-b border-amber-500/40 pb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-7 rounded overflow-hidden shadow border border-amber-600" dangerouslySetInnerHTML={{ __html: selectedC.flagSvg }}></div>
                    <div>
                      <h3 className="text-lg font-black text-amber-950">{selectedC.name}</h3>
                      <p className="text-xs text-amber-800">القائد: {selectedC.leader} ({selectedC.capital})</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedCountryId(null)} className="text-amber-900 hover:text-black">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs mb-4 text-slate-800 bg-white/50 p-3 rounded-xl">
                  <div>👥 السكان: {selectedC.population} مليون</div>
                  <div>💰 الميزانية: ${selectedC.budget}M</div>
                  <div>🪖 الجيش: {selectedC.army.toLocaleString()}</div>
                  <div>❤️ الشعبية: {selectedC.popularity}%</div>
                  <div>⚡ الطاقة: {selectedC.energy}</div>
                  <div>🏭 الصناعة: {selectedC.industry}</div>
                </div>

                {selectedC.id !== gameState.playerCountryId && (
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <button
                        onClick={() => doDiplomacyAction('embassy')}
                        disabled={selectedC.hasEmbassy}
                        className="flex-1 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow"
                      >
                        {selectedC.hasEmbassy ? 'سفارة قائمة 🏛️' : 'فتح سفارة (1 AP)'}
                      </button>
                      <button
                        onClick={() => doDiplomacyAction('alliance')}
                        disabled={selectedC.isAlliance}
                        className="flex-1 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow"
                      >
                        {selectedC.isAlliance ? 'حلف استراتيجي 🤝' : 'طلب تحالف (1 AP)'}
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => doDiplomacyAction('embargo')}
                        className="flex-1 py-2 bg-orange-700 hover:bg-orange-800 text-white rounded-xl text-xs font-bold shadow"
                      >
                        فرض حصار 🚫
                      </button>
                      <button
                        onClick={() => doDiplomacyAction('war')}
                        className="flex-1 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-bold shadow"
                      >
                        إعلان حرب ⚔️
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* MINISTRIES SCREEN (شاشة الوزارات) */}
        {activeTab === 'ministries' && (
          <div className="absolute inset-0 bg-[#0b1329] p-6 overflow-y-auto">
            <div className="max-w-5xl mx-auto">
              <div className="flex justify-between items-center mb-6 border-b border-amber-500/30 pb-4">
                <div>
                  <h2 className="text-3xl font-black text-amber-400">شاشة الوزارات والقطاعات السيادية</h2>
                  <p className="text-sm text-slate-400">قم بترقية الوزارات لتعزيز موارد الدولة ودخل الخزينة العامة.</p>
                </div>
                <div className="bg-slate-800 px-4 py-2 rounded-xl border border-amber-500/50 text-amber-300 font-bold">
                  ميزانية الدولة: ${playerCountry.budget.toLocaleString()}M
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {Object.values(gameState.ministries).map((m) => (
                  <div key={m.id} className="game-panel rounded-2xl p-5 flex flex-col justify-between border-2 border-amber-500 shadow-xl">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="p-3 bg-amber-200/60 rounded-xl">
                          {getMinistryIcon(m.icon)}
                        </div>
                        <span className="bg-amber-600 text-white text-xs px-2.5 py-1 rounded-full font-bold">
                          مستوى {m.level}
                        </span>
                      </div>
                      <h3 className="font-black text-amber-950 text-lg mb-1">{m.name}</h3>
                      <p className="text-xs text-slate-700 mb-2">{m.description}</p>
                      <p className="text-[11px] font-bold text-amber-800 mb-4 bg-white/50 p-2 rounded-lg">{m.effect}</p>
                    </div>

                    <button
                      onClick={() => upgradeMinistry(m.id)}
                      className="w-full py-2.5 rounded-xl font-bold gold-gradient text-slate-950 text-xs shadow hover:opacity-95 flex items-center justify-center gap-1"
                    >
                      ترقية الوزارة (${m.cost}M) ⬆️
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* DIPLOMACY & TRADE SCREEN */}
        {activeTab === 'diplomacy' && (
          <div className="absolute inset-0 bg-[#0b1329] p-6 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-3xl font-black text-amber-400 mb-2">علاقات التجارة والدبلوماسية</h2>
              <p className="text-sm text-slate-400 mb-6">تبادل الموارد وعقد الصفقات مع دول العالم.</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-900/80 p-6 rounded-2xl border border-amber-500/40">
                  <h3 className="text-amber-300 font-bold text-lg mb-4 flex items-center gap-2">
                    <Store className="w-5 h-5 text-amber-400" /> استيراد السلع والموارد
                  </h3>

                  <div className="flex flex-col gap-4">
                    <div>
                      <label className="text-xs text-slate-300 mb-1 block">اختر الدولة الشريكة:</label>
                      <select
                        value={selectedCountryId || ''}
                        onChange={(e) => setSelectedCountryId(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white text-sm"
                      >
                        <option value="">-- اختر دولة --</option>
                        {Object.values(gameState.countries)
                          .filter((c) => c.id !== gameState.playerCountryId)
                          .map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs text-slate-300 mb-1 block">نوع المورد:</label>
                      <select
                        value={tradeResource}
                        onChange={(e) => setTradeResource(e.target.value as any)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white text-sm"
                      >
                        <option value="food">غذاء (Food)</option>
                        <option value="energy">طاقة (Energy)</option>
                        <option value="industry">صناعة (Industry)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs text-slate-300 mb-1 block">الكمية: {tradeAmount} وحدة (التكلفة: ${tradeAmount * 2}M)</label>
                      <input
                        type="range"
                        min="50"
                        max="500"
                        step="50"
                        value={tradeAmount}
                        onChange={(e) => setTradeAmount(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>

                    <button
                      onClick={executeTrade}
                      disabled={!selectedCountryId}
                      className="w-full py-3 rounded-xl font-bold gold-gradient text-slate-950 disabled:opacity-50 shadow"
                    >
                      إتمام صفقة الاستيراد 🤝
                    </button>
                  </div>
                </div>

                {/* Chat / Communications */}
                <div className="bg-slate-900/80 p-6 rounded-2xl border border-amber-500/40 flex flex-col">
                  <h3 className="text-amber-300 font-bold text-lg mb-4 flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-amber-400" /> اتصالات القادة
                  </h3>
                  <div className="flex-1 bg-slate-950/60 rounded-xl p-4 mb-4 h-48 overflow-y-auto border border-slate-800 flex flex-col gap-2">
                    {chatHistory.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center my-auto">اختر دولة وأرسل رسالة دبلوماسية أو استفسار.</p>
                    ) : (
                      chatHistory.map((msg, i) => (
                        <div key={i} className={`p-2.5 rounded-xl text-xs ${msg.sender === 'الرئيس' ? 'bg-amber-500/20 text-amber-200 self-end' : 'bg-slate-800 text-slate-300 self-start'}`}>
                          <strong>{msg.sender}:</strong> {msg.text}
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="اكتب رسالة للقائد..."
                      value={chatMessage}
                      onChange={(e) => setChatMessage(e.target.value)}
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 text-xs text-white"
                    />
                    <button
                      onClick={() => {
                        if (!chatMessage || !selectedC) return;
                        setChatHistory([
                          ...chatHistory,
                          { sender: 'الرئيس', text: chatMessage },
                          { sender: selectedC.leader, text: `تلقينا رسالتكم يا صاحب الفخامة، ونتطلع لتعزيز أواصر التعاون المشترك.` }
                        ]);
                        setChatMessage('');
                      }}
                      className="p-3 gold-gradient rounded-xl text-slate-950 font-bold"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ARMY & WARS SCREEN */}
        {activeTab === 'army' && (
          <div className="absolute inset-0 bg-[#0b1329] p-6 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-3xl font-black text-amber-400 mb-2">القوات المسلحة والدفاع الوطني</h2>
              <p className="text-sm text-slate-400 mb-6">إدارة الجيوش، التجنيد، والعمليات الحربية الاستراتيجية.</p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="game-panel rounded-2xl p-5 border-2 border-amber-600">
                  <div className="text-amber-800 font-bold text-sm mb-1">إجمالي الجيش النشط</div>
                  <div className="text-3xl font-black text-amber-950" dir="ltr">{playerCountry.army.toLocaleString()}</div>
                  <p className="text-[11px] text-slate-700 mt-2">تكلفة الصيانة الشهرية تعتمد على حجم القوات.</p>
                </div>
                <div className="game-panel rounded-2xl p-5 border-2 border-amber-600">
                  <div className="text-amber-800 font-bold text-sm mb-1">القوة الصناعية والتقنية</div>
                  <div className="text-3xl font-black text-amber-950">{playerCountry.industry} وحدة</div>
                  <p className="text-[11px] text-slate-700 mt-2">تدعم القدرة الهجومية والدفاعية العسكرية.</p>
                </div>
                <div className="game-panel rounded-2xl p-5 border-2 border-amber-600">
                  <div className="text-amber-800 font-bold text-sm mb-1">الاستقرار والشعبية</div>
                  <div className="text-3xl font-black text-amber-950" dir="ltr">{playerCountry.popularity}%</div>
                  <p className="text-[11px] text-slate-700 mt-2">تحت خط 10% يؤدي لانقلاب شعبي.</p>
                </div>
              </div>

              <div className="bg-slate-900/80 p-6 rounded-2xl border border-amber-500/40">
                <h3 className="text-amber-300 font-bold text-lg mb-4">التجنيد العسكري ورفع الجاهزية</h3>
                <div className="flex gap-4">
                  <button
                    onClick={() => {
                      if (!consumeOrderPoint()) return;
                      playerCountry.army += 25000;
                      playerCountry.budget -= 500;
                      setGameState({ ...gameState });
                      alert('تم تجنيد 25,000 جندي جديد بنجاح.');
                    }}
                    className="flex-1 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-sm shadow"
                  >
                    تجنيد 25 ألف جندي (التكلفة: $500M)
                  </button>
                  <button
                    onClick={() => {
                      if (!consumeOrderPoint()) return;
                      playerCountry.industry += 100;
                      playerCountry.budget -= 1000;
                      setGameState({ ...gameState });
                      alert('تم تطوير الترسانة العسكرية والصناعية.');
                    }}
                    className="flex-1 py-3 bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-bold text-sm shadow"
                  >
                    تطوير الترسانة العسكرية (التكلفة: $1000M)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LOGS / MENU SCREEN */}
        {activeTab === 'menu' && (
          <div className="absolute inset-0 bg-[#0b1329] p-6 overflow-y-auto">
            <div className="max-w-3xl mx-auto">
              <h2 className="text-3xl font-black text-amber-400 mb-2">سجلات الرئاسة والأحداث</h2>
              <p className="text-sm text-slate-400 mb-6">السجل التاريخي لقراراتك ومراسيمك السيادية.</p>

              <div className="flex flex-col gap-3 mb-8">
                {gameState.logs.map((log) => (
                  <div key={log.id} className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl flex items-start gap-4">
                    <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-1 rounded font-bold shrink-0">{log.date}</span>
                    <p className="text-sm text-slate-200">{log.text}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-4">
                <button
                  onClick={resetGame}
                  className="px-6 py-3 bg-red-700 hover:bg-red-800 text-white font-bold rounded-xl shadow"
                >
                  إعادة تشغيل اللعبة بالكامل 🔄
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM NAVIGATION BAR & DATE PLATE */}
      <footer className="chrome-header h-20 px-6 flex items-center justify-between z-20 shrink-0">
        {/* Date Plate on Bottom-Left */}
        <div className="bg-slate-900/90 border border-amber-500/50 px-4 py-2 rounded-xl text-amber-300 font-bold text-sm flex items-center gap-2 shadow-inner" dir="ltr">
          <span>📅 {String(gameState.date.month).padStart(2, '0')}.{gameState.date.year}</span>
        </div>

        {/* Center Circular Gold Beveled Navigation Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTab('map')}
            className={`w-12 h-12 rounded-full flex items-center justify-center font-bold shadow-lg transition transform hover:scale-110 ${
              activeTab === 'map' ? 'gold-gradient text-slate-950 scale-105 border-2 border-white' : 'bg-slate-800 text-amber-400 border border-amber-500/60'
            }`}
            title="الخريطة العالمية"
          >
            <Globe className="w-5 h-5" />
          </button>
          <button
            onClick={() => setActiveTab('ministries')}
            className={`w-12 h-12 rounded-full flex items-center justify-center font-bold shadow-lg transition transform hover:scale-110 ${
              activeTab === 'ministries' ? 'gold-gradient text-slate-950 scale-105 border-2 border-white' : 'bg-slate-800 text-amber-400 border border-amber-500/60'
            }`}
            title="شاشة الوزارات"
          >
            <Building2 className="w-5 h-5" />
          </button>
          <button
            onClick={() => setActiveTab('diplomacy')}
            className={`w-12 h-12 rounded-full flex items-center justify-center font-bold shadow-lg transition transform hover:scale-110 ${
              activeTab === 'diplomacy' ? 'gold-gradient text-slate-950 scale-105 border-2 border-white' : 'bg-slate-800 text-amber-400 border border-amber-500/60'
            }`}
            title="الدبلوماسية والتجارة"
          >
            <Store className="w-5 h-5" />
          </button>
          <button
            onClick={() => setActiveTab('army')}
            className={`w-12 h-12 rounded-full flex items-center justify-center font-bold shadow-lg transition transform hover:scale-110 ${
              activeTab === 'army' ? 'gold-gradient text-slate-950 scale-105 border-2 border-white' : 'bg-slate-800 text-amber-400 border border-amber-500/60'
            }`}
            title="الجيش والدفاع"
          >
            <Sword className="w-5 h-5" />
          </button>
          <button
            onClick={() => setActiveTab('menu')}
            className={`w-12 h-12 rounded-full flex items-center justify-center font-bold shadow-lg transition transform hover:scale-110 ${
              activeTab === 'menu' ? 'gold-gradient text-slate-950 scale-105 border-2 border-white' : 'bg-slate-800 text-amber-400 border border-amber-500/60'
            }`}
            title="السجلات والقائمة"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        {/* Right: Next Turn / Play Button */}
        <div className="flex items-center gap-3">
          <div className="hidden md:flex flex-col text-left">
            <span className="text-xs text-amber-400 font-bold">نقاط الأوامر</span>
            <span className="text-sm font-black text-white" dir="ltr">{gameState.orderPoints} / {gameState.maxOrderPoints} ⚡</span>
          </div>
          <button
            onClick={handleNextTurn}
            className="px-6 py-3 rounded-2xl gold-gradient text-slate-950 font-black text-base shadow-xl flex items-center gap-2 hover:opacity-95 transform hover:scale-105 transition"
          >
            <span>إنهاء الشهر</span>
            <Play className="w-5 h-5 fill-slate-950" />
          </button>
        </div>
      </footer>
    </div>
  );
}
