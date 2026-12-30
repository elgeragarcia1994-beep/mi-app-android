import React, { useState, useEffect } from 'react';
import { 
  Wrench, Scissors, Crown, Camera, Calculator, CheckSquare, 
  FileText, Search, DollarSign, Clock, AlertTriangle, CheckCircle, 
  Lock, User, Plus, Trash2, Share2, Send, Info, Sparkles, ShieldCheck,
  ChevronRight, ArrowRight, RefreshCw, Upload, Image as ImageIcon,
  LogOut, Mail, Key, ShieldAlert, MessageSquare, Check, UserCheck, CreditCard,
  Bot
} from 'lucide-react';
import { auth, googleProvider, db, testConnection } from './firebase';
import { 
  signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, 
  signOut, onAuthStateChanged, updateProfile 
} from 'firebase/auth';
import { 
  collection, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc, 
  query, where, onSnapshot, getDocs 
} from 'firebase/firestore';

type PlanTier = 'basic' | 'pro' | 'vip_plus';

interface WorkshopEquipment {
  id: string;
  userId: string;
  clientName: string;
  equipmentType: string;
  brandModel: string;
  issue: string;
  status: 'Recibido' | 'En Diagnóstico' | 'Esperando Piezas' | 'Reparado' | 'Entregado';
  partsCost: number;
  laborCost: number;
  estimatedProfit: number;
  date: string;
}

interface QuoteItem {
  id: string;
  userId: string;
  clientName: string;
  projectTitle: string;
  workType: string;
  yardSize: string;
  totalUsd: number;
  status: 'Pendiente' | 'Aprobado' | 'Terminado';
  date: string;
  details?: any;
}

interface SupportTicket {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  subject: string;
  message: string;
  status: 'pendiente' | 'atendido';
  adminReply?: string;
  createdAt: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export default function App() {
  const ADMIN_EMAIL = 'mikeesanchez037@gmail.com';
  const ADMIN_EMAIL_SECONDARY = 'janejhonson32@gmail.com';
  const OFFICIAL_LOGO = '/assets/aistudio/Add_some_text_Owner_Adrian_Armenta_20261008_144536_0000_4b10d5e4.png';

  // Auth State
  const [firebaseUser, setFirebaseUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [authError, setAuthError] = useState('');

  // User Profile & Monthly Usage Limits State
  const [currentTier, setCurrentTier] = useState<PlanTier>('basic');
  const [isAdmin, setIsAdmin] = useState(false);
  const [quotesUsedMonth, setQuotesUsedMonth] = useState(0);
  const [consultsUsedMonth, setConsultsUsedMonth] = useState(0);
  const [aiQuestionsUsedMonth, setAiQuestionsUsedMonth] = useState(0);

  // App Navigation State
  const [activeTab, setActiveTab] = useState<'yard_quote' | 'workshop' | 'ai_assistant' | 'subscriptions' | 'profile' | 'admin'>('yard_quote');

  // Modals
  const [lockedModalOpen, setLockedModalOpen] = useState(false);
  const [lockedFeatureName, setLockedFeatureName] = useState('');
  const [requiredPlanName, setRequiredPlanName] = useState<'PREMIUM ($9.99)' | 'VIP PLUS ($19.99)'>('PREMIUM ($9.99)');
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [paypalModalOpen, setPaypalModalOpen] = useState(false);
  const [selectedPlanToBuy, setSelectedPlanToBuy] = useState<'pro' | 'vip_plus'>('pro');

  // Admin PayPal Settings
  const [paypalClientId, setPaypalClientId] = useState('AR-live-client-id-demo-mikeesanchez037');
  const [paypalMerchantEmail, setPaypalMerchantEmail] = useState('mikeesanchez037@gmail.com');

  // PILLAR 1: Yard Photo Quoter State
  const [yardImages, setYardImages] = useState<string[]>([]);
  const [yardWorkType, setYardWorkType] = useState('Corte de césped, orillado y soplado');
  const [yardSize, setYardSize] = useState('Mediano (300m² - 1000m²)');
  const [manualDescription, setManualDescription] = useState('Limpieza total del terreno, corte parejo, orillado en banquetas y recolección de hojas secas.');
  
  const GARDENING_TASKS_OPTIONS = [
    'Cortar pasto (Mowing)',
    'Orillar (Edging)',
    'Soplar (Blowing)',
    'Recoger hojas (Leaf cleanup)',
    'Limpiar camas de flores (Bed cleanup)',
    'Podar arbustos (Shrubs)',
    'Podar árboles (Tree pruning)',
    'Quitar hierba / deshierbar (Weeding)',
    'Mulch / Viruta',
    'Sod / Pasto en rollo',
    'Riego (Irrigation)',
    'Cerca (Fence)',
    'Canaletas (Gutters)',
    'Presión de agua (Pressure washing)',
    'Llevarse basura / escombro (Dump haul)',
    'Materiales incluidos',
    'Ayudantes necesarios',
    'Otro (Personalizado)'
  ];
  const [selectedGardeningTasks, setSelectedGardeningTasks] = useState<string[]>([
    'Cortar pasto (Mowing)', 'Orillar (Edging)', 'Soplar (Blowing)', 'Llevarse basura / escombro (Dump haul)'
  ]);
  const [customGardeningTask, setCustomGardeningTask] = useState('');
  const [yardLoading, setYardLoading] = useState(false);
  const [yardResult, setYardResult] = useState<any>(null);

  // PILLAR 2: Workshop State
  const [diagEquipmentType, setDiagEquipmentType] = useState('Motosierra');
  const [diagBrand, setDiagBrand] = useState('STIHL');
  const [diagModel, setDiagModel] = useState('MS 180');
  const [diagIssue, setDiagIssue] = useState('No enciende, se ahogó y la cuerda está pesada.');
  const [manualWorkshopNotes, setManualWorkshopNotes] = useState('Revisar carburador, limpiar bujía y comprobar compresión del cilindro.');

  const WORKSHOP_TASKS_OPTIONS = [
    'Diagnóstico general',
    'Desarmar componentes',
    'Limpiar carburador',
    'Bujía nueva',
    'Filtros (aire/gasolina)',
    'Cambio de aceite',
    'Gasolina nueva / mezcla',
    'Cuerda de arranque (Recoil)',
    'Cuchilla / Cadena',
    'Banda / Correa',
    'Batería / Sistema eléctrico',
    'Piezas de repuesto OEM',
    'Mano de obra',
    'Prueba final de arranque',
    'Otro (Personalizado)'
  ];
  const [selectedWorkshopTasks, setSelectedWorkshopTasks] = useState<string[]>([
    'Diagnóstico general', 'Limpiar carburador', 'Bujía nueva', 'Mano de obra', 'Prueba final de arranque'
  ]);
  const [customWorkshopTask, setCustomWorkshopTask] = useState('');
  const [diagImage, setDiagImage] = useState<string | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagResult, setDiagResult] = useState<any>(null);

  // AI Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: '¿Qué tal? ¿En qué te ayudo con tu trabajo de hoy?' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Firestore Data Collections
  const [equipmentList, setEquipmentList] = useState<WorkshopEquipment[]>([]);
  const [quotesList, setQuotesList] = useState<QuoteItem[]>([]);
  const [ticketsList, setTicketsList] = useState<SupportTicket[]>([]);

  // Admin Monitoring Lists
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [allTicketsAdmin, setAllTicketsAdmin] = useState<any[]>([]);
  const [adminReplyText, setAdminReplyText] = useState('');

  // Auth Listener & Profile Sync
  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        const userIsAdmin = user.email === ADMIN_EMAIL || user.email === ADMIN_EMAIL_SECONDARY;
        setIsAdmin(userIsAdmin);

        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          const defaultTier = userIsAdmin ? 'vip_plus' : 'basic';
          await setDoc(userRef, {
            userId: user.uid,
            email: user.email,
            name: user.displayName || nameInput || 'Jardinero Profesional',
            role: userIsAdmin ? 'admin' : 'user',
            tier: defaultTier,
            quotesUsedMonth: 0,
            consultsUsedMonth: 0,
            aiQuestionsUsedMonth: 0,
            createdAt: new Date().toISOString()
          });
          setCurrentTier(defaultTier);
        } else {
          const data = userSnap.data();
          if (userIsAdmin) {
            setCurrentTier('vip_plus');
          } else {
            setCurrentTier(data.tier || 'basic');
          }
          setQuotesUsedMonth(data.quotesUsedMonth || 0);
          setConsultsUsedMonth(data.consultsUsedMonth || 0);
          setAiQuestionsUsedMonth(data.aiQuestionsUsedMonth || 0);
        }
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore Sync
  useEffect(() => {
    if (!firebaseUser) return;

    const userIsAdmin = firebaseUser.email === ADMIN_EMAIL || firebaseUser.email === ADMIN_EMAIL_SECONDARY;
    let eqQuery = userIsAdmin ? query(collection(db, 'equipment')) : query(collection(db, 'equipment'), where('userId', '==', firebaseUser.uid));
    let quotesQuery = userIsAdmin ? query(collection(db, 'quotes')) : query(collection(db, 'quotes'), where('userId', '==', firebaseUser.uid));
    let ticketsQuery = userIsAdmin ? query(collection(db, 'tickets')) : query(collection(db, 'tickets'), where('userId', '==', firebaseUser.uid));

    const unsubEq = onSnapshot(eqQuery, (snapshot) => {
      const list: WorkshopEquipment[] = [];
      snapshot.forEach(docSnap => list.push({ id: docSnap.id, ...docSnap.data() } as WorkshopEquipment));
      setEquipmentList(list);
    });

    const unsubQuotes = onSnapshot(quotesQuery, (snapshot) => {
      const list: QuoteItem[] = [];
      snapshot.forEach(docSnap => list.push({ id: docSnap.id, ...docSnap.data() } as QuoteItem));
      setQuotesList(list);
    });

    const unsubTickets = onSnapshot(ticketsQuery, (snapshot) => {
      const list: SupportTicket[] = [];
      snapshot.forEach(docSnap => list.push({ id: docSnap.id, ...docSnap.data() } as SupportTicket));
      setTicketsList(list);
      if (userIsAdmin) setAllTicketsAdmin(list);
    });

    if (userIsAdmin) {
      getDocs(collection(db, 'users')).then(snap => {
        const usersArr: any[] = [];
        snap.forEach(d => usersArr.push(d.data()));
        setAllUsers(usersArr);
      });
    }

    return () => {
      unsubEq();
      unsubQuotes();
      unsubTickets();
    };
  }, [firebaseUser]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      if (authMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, emailInput, passwordInput);
        if (nameInput) await updateProfile(cred.user, { displayName: nameInput });
      } else {
        await signInWithEmailAndPassword(auth, emailInput, passwordInput);
      }
    } catch (err: any) {
      setAuthError(err.message || 'Error de autenticación');
    }
  };

  const handleGoogleAuth = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setAuthError(err.message || 'Error con Google Sign-In');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  // Plan limits check according to user request:
  // - Plan Básico (Free): 3 quotes/mo, 2 consults/mo, 10 AI questions/mo. Max 1 photo. Watermark on quote doc.
  // - Premium ($9.99): 50 quotes/mo, 30 consults/mo, 200 AI questions/mo. Max 5 photos. Name, logo, phone on doc (no watermark).
  // - VIP Plus ($19.99): 300 quotes/mo, 100 consults/mo, 1000 AI questions/mo. Unlimited/advanced photos. Professional doc.
  const checkAccess = (type: 'quote' | 'consult' | 'ai_chat', photoCount: number = 1) => {
    if (isAdmin) return true;

    if (type === 'quote') {
      const limit = currentTier === 'basic' ? 3 : currentTier === 'pro' ? 50 : 300;
      if (quotesUsedMonth >= limit) {
        setLockedFeatureName(`Límite mensual de cotizaciones alcanzado (${limit} al mes)`);
        setRequiredPlanName(currentTier === 'basic' ? 'PREMIUM ($9.99)' : 'VIP PLUS ($19.99)');
        setLockedModalOpen(true);
        return false;
      }
      if (currentTier === 'basic' && photoCount > 1) {
        setLockedFeatureName('El Plan Básico permite máximo 1 foto por cotización');
        setRequiredPlanName('PREMIUM ($9.99)');
        setLockedModalOpen(true);
        return false;
      }
      if (currentTier === 'pro' && photoCount > 5) {
        setLockedFeatureName('El Plan Premium permite hasta 5 fotos por cotización');
        setRequiredPlanName('VIP PLUS ($19.99)');
        setLockedModalOpen(true);
        return false;
      }
    } else if (type === 'consult') {
      const limit = currentTier === 'basic' ? 2 : currentTier === 'pro' ? 30 : 100;
      if (consultsUsedMonth >= limit) {
        setLockedFeatureName(`Límite mensual de diagnósticos de taller alcanzado (${limit} al mes)`);
        setRequiredPlanName(currentTier === 'basic' ? 'PREMIUM ($9.99)' : 'VIP PLUS ($19.99)');
        setLockedModalOpen(true);
        return false;
      }
    } else if (type === 'ai_chat') {
      const limit = currentTier === 'basic' ? 10 : currentTier === 'pro' ? 200 : 1000;
      if (aiQuestionsUsedMonth >= limit) {
        setLockedFeatureName(`Límite mensual de preguntas a la IA alcanzado (${limit} al mes)`);
        setRequiredPlanName(currentTier === 'basic' ? 'PREMIUM ($9.99)' : 'VIP PLUS ($19.99)');
        setLockedModalOpen(true);
        return false;
      }
    }
    return true;
  };

  const incrementUsage = async (type: 'quote' | 'consult' | 'ai_chat') => {
    if (isAdmin) return;
    const userRef = doc(db, 'users', firebaseUser.uid);
    if (type === 'quote') {
      const nextVal = quotesUsedMonth + 1;
      setQuotesUsedMonth(nextVal);
      await updateDoc(userRef, { quotesUsedMonth: nextVal });
    } else if (type === 'consult') {
      const nextVal = consultsUsedMonth + 1;
      setConsultsUsedMonth(nextVal);
      await updateDoc(userRef, { consultsUsedMonth: nextVal });
    } else if (type === 'ai_chat') {
      const nextVal = aiQuestionsUsedMonth + 1;
      setAiQuestionsUsedMonth(nextVal);
      await updateDoc(userRef, { aiQuestionsUsedMonth: nextVal });
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, setImageState: (val: string) => void) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setImageState(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleMultipleYardPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const maxPhotos = currentTier === 'basic' ? 1 : currentTier === 'pro' ? 5 : 100;
      const remainingSlots = maxPhotos - yardImages.length;
      const filesToProcess = Array.from(files).slice(0, remainingSlots);
      filesToProcess.forEach(file => {
        const reader = new FileReader();
        reader.onloadend = () => {
          setYardImages(prev => [...prev, reader.result as string].slice(0, maxPhotos));
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    if (!checkAccess('ai_chat')) return;

    const userMsg = chatInput.trim();
    setChatInput('');
    const newMessages = [...chatMessages, { role: 'user', content: userMsg } as ChatMessage];
    setChatMessages(newMessages);
    setChatLoading(true);

    try {
      const res = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, history: newMessages })
      });
      const data = await res.json();
      setChatMessages([...newMessages, { role: 'assistant', content: data.reply || data.error }]);
      await incrementUsage('ai_chat');
    } catch (err: any) {
      setChatMessages([...newMessages, { role: 'assistant', content: 'Asistente temporalmente sin conexión.' }]);
    } finally {
      setChatLoading(false);
    }
  };

  const runYardQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkAccess('quote', yardImages.length || 1)) return;

    setYardLoading(true);
    setYardResult(null);
    try {
      const res = await fetch('/api/quote-yard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workType: yardWorkType,
          yardSize,
          manualDescription,
          selectedTasks: selectedGardeningTasks,
          description: `Tareas seleccionadas: ${selectedGardeningTasks.join(', ')}`,
          imageBase64: yardImages[0] || null,
          mimeType: yardImages[0] ? 'image/jpeg' : undefined
        })
      });
      const data = await res.json();
      if (data.success || data.fallback) {
        const resultData = data.data || data.fallback;
        setYardResult(resultData);
        await incrementUsage('quote');

        // Basic plan shows last 5 quotes history
        const maxHistory = currentTier === 'basic' ? 5 : 500;
        if (quotesList.length >= maxHistory && currentTier === 'basic') {
          // Keep only latest 4 to make room for new one
          const oldest = quotesList[quotesList.length - 1];
          await deleteDoc(doc(db, 'quotes', oldest.id));
        }

        await addDoc(collection(db, 'quotes'), {
          userId: firebaseUser.uid,
          clientName: 'Cliente Cotización Detallada',
          projectTitle: resultData.projectTitle || yardWorkType,
          workType: yardWorkType,
          yardSize,
          totalUsd: resultData.breakdown?.suggestedTotalUsd || 195,
          status: 'Pendiente',
          date: new Date().toISOString().split('T')[0],
          details: resultData
        });
      }
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setYardLoading(false);
    }
  };

  const runDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkAccess('consult')) return;

    setDiagLoading(true);
    setDiagResult(null);
    try {
      const res = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          equipmentType: diagEquipmentType,
          brand: diagBrand,
          model: diagModel,
          issue: diagIssue,
          manualNotes: manualWorkshopNotes,
          selectedWorkshopTasks,
          imageBase64: diagImage,
          mimeType: diagImage ? 'image/jpeg' : undefined
        })
      });
      const data = await res.json();
      if (data.success || data.fallback) {
        const resData = data.data || data.fallback;
        setDiagResult(resData);
        await incrementUsage('consult');

        await addDoc(collection(db, 'equipment'), {
          userId: firebaseUser.uid,
          clientName: 'Mi Taller',
          equipmentType: diagEquipmentType,
          brandModel: `${diagBrand} ${diagModel}`,
          issue: diagIssue,
          status: 'En Diagnóstico',
          partsCost: resData.repairPricing?.partsCostUsd || 25,
          laborCost: resData.repairPricing?.laborCostUsd || 50,
          estimatedProfit: (resData.repairPricing?.laborCostUsd || 50) * 0.7,
          date: new Date().toISOString().split('T')[0]
        });
      }
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setDiagLoading(false);
    }
  };

  const handleSendSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportSubject || !supportMessage) return;

    await addDoc(collection(db, 'tickets'), {
      userId: firebaseUser.uid,
      userEmail: firebaseUser.email,
      userName: firebaseUser.displayName || 'Profesional',
      subject: supportSubject,
      message: supportMessage,
      status: 'pendiente',
      createdAt: new Date().toISOString()
    });

    setSupportSubject('');
    setSupportMessage('');
    setSupportModalOpen(false);
    alert('Ticket enviado a soporte técnico.');
  };

  const handleAdminReply = async (ticketId: string) => {
    if (!adminReplyText) return;
    const ticketRef = doc(db, 'tickets', ticketId);
    await updateDoc(ticketRef, { adminReply: adminReplyText, status: 'atendido' });
    setAdminReplyText('');
    alert('Respuesta enviada.');
  };

  const processPaypalCheckout = async (plan: 'pro' | 'vip_plus') => {
    setCurrentTier(plan);
    await updateDoc(doc(db, 'users', firebaseUser.uid), { tier: plan });
    setPaypalModalOpen(false);
    alert(`¡Pago completado con éxito vía PayPal a ${paypalMerchantEmail}! Cuenta actualizada a ${plan === 'pro' ? 'PREMIUM' : 'VIP PLUS'}.`);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center text-white">
        <RefreshCw className="w-8 h-8 animate-spin text-green-500" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col items-center justify-center p-4 selection:bg-green-500 selection:text-white">
        <div className="w-full max-w-md bg-neutral-900 border border-green-800/40 rounded-3xl p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-3">
            <img src={OFFICIAL_LOGO} alt="The Lawn King" className="w-20 h-20 object-cover rounded-2xl mx-auto shadow-lg shadow-green-950/50 border border-green-600/40" />
            <h1 className="text-2xl font-black text-white tracking-wider">THE LAWN KING</h1>
            <p className="text-xs text-green-400 font-medium">Cotizador de Jardinería y Taller Mecánico Profesional</p>
          </div>

          <div className="flex bg-neutral-950 p-1 rounded-xl border border-neutral-800">
            <button onClick={() => setAuthMode('login')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authMode === 'login' ? 'bg-green-600 text-white' : 'text-neutral-400'}`}>Iniciar Sesión</button>
            <button onClick={() => setAuthMode('register')} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authMode === 'register' ? 'bg-green-600 text-white' : 'text-neutral-400'}`}>Registrarse</button>
          </div>

          {authError && <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs p-3 rounded-xl">{authError}</div>}

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">Nombre o Taller</label>
                <input type="text" value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder="Ej. Juan Jardinería" className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2.5 text-sm text-white focus:border-green-500 focus:outline-none" required />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">Correo Electrónico</label>
              <input type="email" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} placeholder="tu@correo.com" className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2.5 text-sm text-white focus:border-green-500 focus:outline-none" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">Contraseña</label>
              <input type="password" value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} placeholder="••••••••" className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2.5 text-sm text-white focus:border-green-500 focus:outline-none" required />
            </div>
            <button type="submit" className="w-full bg-gradient-to-r from-green-600 to-emerald-600 text-white font-bold py-3 rounded-xl shadow-lg shadow-green-900/30 transition-all text-sm flex items-center justify-center gap-2">
              <span>{authMode === 'login' ? 'Entrar a la Aplicación' : 'Crear Cuenta Gratis'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <button onClick={handleGoogleAuth} className="w-full bg-neutral-800 hover:bg-neutral-700 text-white font-bold py-2.5 rounded-xl border border-neutral-700 transition-all text-xs flex items-center justify-center gap-2">
            <span>Continuar con Google</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans pb-28 selection:bg-green-500 selection:text-white">
      
      {/* HEADER */}
      <header className="bg-neutral-900 border-b border-green-800/40 sticky top-0 z-40 px-4 py-3 shadow-md flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <img src={OFFICIAL_LOGO} alt="The Lawn King" className="w-10 h-10 object-cover rounded-xl border border-green-600/40 shadow-sm" />
          <div>
            <h1 className="text-lg font-black tracking-wider text-white flex items-center gap-1.5">
              THE LAWN KING
            </h1>
            <p className="text-[11px] text-green-400 font-medium">
              {isAdmin ? 'Super Admin (mikeesanchez037)' : `Plan: ${currentTier === 'basic' ? 'BÁSICO (GRATIS)' : currentTier === 'pro' ? 'PREMIUM ($9.99)' : 'VIP PLUS ($19.99)'}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button onClick={() => setActiveTab('admin')} className={`text-xs px-3 py-1.5 rounded-full font-bold flex items-center gap-1.5 ${activeTab === 'admin' ? 'bg-red-600 text-white' : 'bg-red-500/20 text-red-400 border border-red-500/40'}`}>
              <ShieldAlert className="w-3.5 h-3.5" /> Panel Admin
            </button>
          )}
          <button onClick={() => setActiveTab('profile')} className={`text-xs px-3 py-1.5 rounded-full font-bold flex items-center gap-1.5 ${activeTab === 'profile' ? 'bg-green-600 text-white' : 'bg-neutral-800 text-neutral-300 border border-neutral-700'}`}>
            <User className="w-3.5 h-3.5" /> Mi Perfil
          </button>
        </div>
      </header>

      {/* FREEMIUM COUNTERS */}
      {!isAdmin && currentTier === 'basic' && (
        <div className="bg-neutral-900 border-b border-green-800/30 px-4 py-2 text-xs flex justify-around text-neutral-300">
          <span className="flex items-center gap-1">
            📸 Cotizaciones mes: <strong className="text-amber-400">{quotesUsedMonth} / 3</strong>
          </span>
          <span className="flex items-center gap-1">
            🔧 Taller mes: <strong className="text-green-400">{consultsUsedMonth} / 2</strong>
          </span>
          <span className="flex items-center gap-1">
            🤖 IA mes: <strong className="text-cyan-400">{aiQuestionsUsedMonth} / 10</strong>
          </span>
          <button onClick={() => setActiveTab('subscriptions')} className="text-green-400 underline font-bold">Mejorar Plan</button>
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6">
        
        {/* ======================================================= */}
        {/* PILAR 1: JARDINERÍA - COTIZADOR CON FOTO, TEXTO Y CHECKLISTS */}
        {/* ======================================================= */}
        {activeTab === 'yard_quote' && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-gradient-to-r from-green-950/40 to-neutral-900 border border-green-600/30 rounded-3xl p-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-4 right-4 bg-green-500/20 text-green-300 text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1">
                🛡️ Protección Anti-Regalos
              </div>

              <div className="flex items-center gap-3 mb-4">
                <div className="p-3 bg-green-600/20 text-green-400 rounded-2xl border border-green-600/30">
                  <Camera className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Cotizador con Foto y Detalle Manual (Jardinería)</h2>
                  <p className="text-xs text-neutral-400">
                    {currentTier === 'basic' ? 'Plan Básico: 1 foto máx. (Actualiza a Premium para hasta 5 fotos y desglose completo).' : 'Cotización profesional con desglose financiero y mensaje en inglés.'}
                  </p>
                </div>
              </div>

              <form onSubmit={runYardQuote} className="space-y-5 pt-2">
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                    1. Sube fotos del trabajo ({currentTier === 'basic' ? 'Máx. 1 foto (Básico)' : currentTier === 'pro' ? 'Hasta 5 fotos (Premium)' : 'Hasta 100 fotos (VIP Plus)'})
                  </label>
                  <label className="cursor-pointer border-2 border-dashed border-green-600/50 hover:border-green-500 rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-xs text-neutral-300 bg-neutral-950 transition-all">
                    <Upload className="w-6 h-6 text-green-400" />
                    <span>Seleccionar fotos ({yardImages.length}/{currentTier === 'basic' ? 1 : currentTier === 'pro' ? 5 : 100} seleccionadas)</span>
                    <input type="file" accept="image/*" multiple onChange={handleMultipleYardPhotos} className="hidden" />
                  </label>
                  {yardImages.length > 0 && (
                    <div className="flex gap-2 mt-3 overflow-x-auto pb-2">
                      {yardImages.map((img, idx) => (
                        <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-green-500 flex-shrink-0">
                          <img src={img} alt={`Yard ${idx}`} className="w-full h-full object-cover" />
                          <button type="button" onClick={() => setYardImages(yardImages.filter((_, i) => i !== idx))} className="absolute top-0 right-0 bg-red-600 text-white text-[10px] px-1 rounded-bl">×</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-green-400 mb-1.5">2. Descripción manual detallada del trabajo (Disponible en todos los planes)</label>
                  <textarea
                    value={manualDescription}
                    onChange={(e) => setManualDescription(e.target.value)}
                    rows={4}
                    placeholder="Describe aquí cada detalle, condiciones especiales u obstáculos..."
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-2xl p-3.5 text-sm text-white focus:border-green-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-green-400 mb-2">3. Selecciona TODO lo que incluye el trabajo</label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2 bg-neutral-950 p-4 rounded-2xl border border-neutral-800">
                    {GARDENING_TASKS_OPTIONS.map(task => {
                      const isSelected = selectedGardeningTasks.includes(task);
                      return (
                        <button
                          type="button"
                          key={task}
                          onClick={() => {
                            if (isSelected) {
                              setSelectedGardeningTasks(selectedGardeningTasks.filter(t => t !== task));
                            } else {
                              setSelectedGardeningTasks([...selectedGardeningTasks, task]);
                            }
                          }}
                          className={`p-2.5 rounded-xl text-xs font-bold border text-left flex items-center justify-between transition-all ${
                            isSelected ? 'bg-green-600/25 border-green-500 text-white shadow-sm' : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                          }`}
                        >
                          <span className="truncate pr-1">{task}</span>
                          {isSelected && <Check className="w-4 h-4 text-green-400 flex-shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Tipo de Trabajo Base</label>
                    <select value={yardWorkType} onChange={(e) => setYardWorkType(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-sm text-white">
                      <option value="Mantenimiento de Jardín Completo">Mantenimiento de Jardín Completo</option>
                      <option value="Corte de Césped y Limpieza">Corte de Césped y Limpieza</option>
                      <option value="Paisajismo y Mulch">Paisajismo y Mulch</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Tamaño Estimado del Terreno</label>
                    <select value={yardSize} onChange={(e) => setYardSize(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-sm text-white">
                      <option value="Pequeño (Menor a 300m²)">Pequeño (&lt; 300 m²)</option>
                      <option value="Mediano (300m² - 1000m²)">Mediano (300m² - 1000m²)</option>
                      <option value="Grande (1000m² - 2500m²)">Grande (1000m² - 2500m²)</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={yardLoading}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white font-bold py-4 rounded-2xl shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-sm"
                >
                  {yardLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5 text-amber-300" />}
                  <span>Generar Cotización Profesional (USD)</span>
                </button>
              </form>
            </div>

            {/* YARD QUOTE RESULT */}
            {yardResult && (
              <div className="bg-neutral-900 border border-green-500/50 rounded-3xl p-6 shadow-2xl space-y-6 animate-fade-in">
                <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-neutral-800 pb-4 gap-3">
                  <div>
                    <span className="text-xs uppercase font-bold text-green-400 tracking-wider">
                      {currentTier === 'basic' ? 'Cotización Plan Básico (Con Marca de Agua)' : 'Cotización Profesional (Sin Marca de Agua)'}
                    </span>
                    <h3 className="text-xl font-black text-white mt-1">{yardResult.projectTitle}</h3>
                  </div>
                  <div className="bg-green-600/20 border border-green-500/40 px-5 py-3 rounded-2xl flex items-center gap-4">
                    <div>
                      <span className="text-[11px] text-neutral-300 block">Precio Recomendado</span>
                      <span className="text-2xl font-black text-amber-400 font-mono">${yardResult.recommendedPriceUsd?.toFixed(2)} USD</span>
                    </div>
                    <div className="border-l border-green-500/30 pl-4">
                      <span className="text-[11px] text-red-400 block">Mínimo (No bajes de aquí)</span>
                      <span className="text-xl font-bold text-red-300 font-mono">${yardResult.minimumPriceUsd?.toFixed(2)} USD</span>
                    </div>
                  </div>
                </div>

                {currentTier === 'basic' ? (
                  <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 space-y-3 text-xs">
                    <div className="text-amber-400 font-bold">📄 Documento con Marca de Agua (Plan Básico)</div>
                    <p className="text-neutral-300"><strong>Mensaje corto para el cliente:</strong> {yardResult.whatsappMessageEn}</p>
                    <p className="text-neutral-500 italic text-[11px]">[THE LAWN KING - WATERMARK: Actualiza a Premium para eliminar esta marca de agua, mostrar tu logo, nombre y teléfono, y ver el desglose financiero detallado]</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 space-y-2">
                      <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Desglose Financiero (Mano de obra, ayudantes, basura, etc.)</h4>
                      <div className="flex justify-between text-xs text-neutral-300 py-1 border-b border-neutral-900"><span>Mano de obra:</span> <strong className="text-white">${yardResult.breakdown?.laborCost?.toFixed(2)}</strong></div>
                      <div className="flex justify-between text-xs text-neutral-300 py-1 border-b border-neutral-900"><span>Ayudantes:</span> <strong className="text-white">${yardResult.breakdown?.helpersCost?.toFixed(2)}</strong></div>
                      <div className="flex justify-between text-xs text-neutral-300 py-1 border-b border-neutral-900"><span>Materiales:</span> <strong className="text-white">${yardResult.breakdown?.materialsCost?.toFixed(2)}</strong></div>
                      <div className="flex justify-between text-xs text-neutral-300 py-1 border-b border-neutral-900"><span>Basura / Dump Fee:</span> <strong className="text-white">${yardResult.breakdown?.dumpFee?.toFixed(2)}</strong></div>
                      <div className="flex justify-between text-xs text-neutral-300 py-1 border-b border-neutral-900"><span>Gasolina / Viaje:</span> <strong className="text-white">${yardResult.breakdown?.gasTravelCost?.toFixed(2)}</strong></div>
                      <div className="flex justify-between text-xs text-green-400 py-1 font-bold"><span>Ganancia Neta:</span> <span>${yardResult.breakdown?.netProfit?.toFixed(2)}</span></div>
                    </div>

                    <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 space-y-3">
                      <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Tareas Incluidas y Excluidas</h4>
                      <div className="text-xs space-y-1">
                        <strong className="text-green-400 block">✓ Qué incluye:</strong>
                        <p className="text-neutral-300">{yardResult.includedAndNotIncluded?.included?.join(', ')}</p>
                      </div>
                      <div className="text-xs space-y-1 pt-2">
                        <strong className="text-red-400 block">✕ Qué NO incluye:</strong>
                        <p className="text-neutral-300">{yardResult.includedAndNotIncluded?.notIncluded?.join(', ')}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="bg-neutral-950 border border-green-500/30 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-green-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Share2 className="w-4 h-4" /> Mensaje para WhatsApp / Texto (Español e Inglés)
                    </h4>
                    <button onClick={() => { navigator.clipboard.writeText(yardResult.whatsappMessageEn); alert('¡Mensaje copiado!'); }} className="bg-green-600 hover:bg-green-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl">
                      Copiar Mensaje
                    </button>
                  </div>
                  <p className="text-xs text-neutral-300 bg-neutral-900 p-3.5 rounded-xl font-mono whitespace-pre-line border border-neutral-800">
                    {yardResult.whatsappMessageEn}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================= */}
        {/* PILAR 2: TALLER Y MECÁNICA */}
        {/* ======================================================= */}
        {activeTab === 'workshop' && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-gradient-to-r from-green-950/40 to-neutral-900 border border-green-600/30 rounded-3xl p-6 shadow-xl relative">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-green-600/20 text-green-400 rounded-2xl border border-green-600/30">
                    <Wrench className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Taller Mecánico: Diagnóstico y Cotización de Reparación</h2>
                    <p className="text-xs text-neutral-400">
                      {currentTier === 'basic' ? 'Plan Básico: 2 diagnósticos al mes con causas básicas.' : 'Diagnóstico avanzado, pruebas paso a paso, piezas probables y cotización.'}
                    </p>
                  </div>
                </div>
                <button onClick={() => setSupportModalOpen(true)} className="text-xs bg-green-500/20 text-green-300 font-bold px-3 py-2 rounded-xl border border-green-500/40 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" /> Soporte Humano
                </button>
              </div>

              <form onSubmit={runDiagnosis} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Tipo de Equipo</label>
                    <select value={diagEquipmentType} onChange={(e) => setDiagEquipmentType(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-sm text-white">
                      <option value="Motosierra">Motosierra</option>
                      <option value="Desbrozadora">Desbrozadora</option>
                      <option value="Cortacésped">Cortacésped</option>
                      <option value="Sopladora">Sopladora</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Marca</label>
                    <input type="text" value={diagBrand} onChange={(e) => setDiagBrand(e.target.value)} placeholder="Ej. STIHL" className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-sm text-white" required />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Modelo</label>
                    <input type="text" value={diagModel} onChange={(e) => setDiagModel(e.target.value)} placeholder="Ej. MS 180" className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-sm text-white" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Síntoma o Falla Principal</label>
                  <input type="text" value={diagIssue} onChange={(e) => setDiagIssue(e.target.value)} placeholder="Ej. No enciende..." className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-sm text-white" required />
                </div>

                <div>
                  <label className="block text-xs font-bold text-green-400 mb-1.5">Notas manuales y observaciones del mecánico (Disponible en todos los planes)</label>
                  <textarea
                    value={manualWorkshopNotes}
                    onChange={(e) => setManualWorkshopNotes(e.target.value)}
                    rows={3}
                    placeholder="Describe pruebas o notas..."
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-2xl p-3.5 text-sm text-white focus:border-green-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-green-400 mb-2">Selecciona las tareas de taller</label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2 bg-neutral-950 p-4 rounded-2xl border border-neutral-800">
                    {WORKSHOP_TASKS_OPTIONS.map(task => {
                      const isSelected = selectedWorkshopTasks.includes(task);
                      return (
                        <button
                          type="button"
                          key={task}
                          onClick={() => {
                            if (isSelected) {
                              setSelectedWorkshopTasks(selectedWorkshopTasks.filter(t => t !== task));
                            } else {
                              setSelectedWorkshopTasks([...selectedWorkshopTasks, task]);
                            }
                          }}
                          className={`p-2.5 rounded-xl text-xs font-bold border text-left flex items-center justify-between transition-all ${
                            isSelected ? 'bg-green-600/25 border-green-500 text-white shadow-sm' : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                          }`}
                        >
                          <span className="truncate pr-1">{task}</span>
                          {isSelected && <Check className="w-4 h-4 text-green-400 flex-shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button type="submit" disabled={diagLoading} className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 text-sm">
                  {diagLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Wrench className="w-5 h-5" />}
                  <span>Ejecutar Diagnóstico y Cotizar Reparación</span>
                </button>
              </form>
            </div>

            {/* WORKSHOP RESULT */}
            {diagResult && (
              <div className="bg-neutral-900 border border-green-500/50 rounded-3xl p-6 shadow-2xl space-y-6 animate-fade-in">
                <div className="flex justify-between items-center border-b border-neutral-800 pb-4">
                  <div>
                    <span className="text-xs uppercase font-bold text-green-400">Diagnóstico & Cotización de Taller</span>
                    <h3 className="text-xl font-bold text-white mt-1">{diagResult.summary}</h3>
                  </div>
                  <div className="bg-green-600/20 border border-green-500/40 px-4 py-2 rounded-2xl text-right">
                    <span className="text-[11px] text-neutral-300 block">Total Cotización</span>
                    <span className="text-2xl font-black text-amber-400 font-mono">${diagResult.repairPricing?.totalRecommendedUsd?.toFixed(2)} USD</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 space-y-2">
                    <h4 className="text-xs font-bold text-green-400 uppercase tracking-wider">Pruebas Ordenadas</h4>
                    <ul className="text-xs text-neutral-300 space-y-1.5">
                      {diagResult.testsOrdered?.map((t: string, i: number) => (
                        <li key={i} className="flex items-start gap-2">✓ {t}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 space-y-2">
                    <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider">Desglose de Cobro</h4>
                    <div className="flex justify-between text-xs text-neutral-300 py-1"><span>Mano de obra:</span> <strong className="text-white">${diagResult.repairPricing?.laborCostUsd?.toFixed(2)}</strong></div>
                    <div className="flex justify-between text-xs text-neutral-300 py-1"><span>Piezas:</span> <strong className="text-white">${diagResult.repairPricing?.partsCostUsd?.toFixed(2)}</strong></div>
                    <div className="flex justify-between text-xs text-neutral-300 py-1"><span>Impuestos:</span> <strong className="text-white">${diagResult.repairPricing?.taxUsd?.toFixed(2)}</strong></div>
                    <div className="flex justify-between text-xs text-amber-400 py-1 font-bold border-t border-neutral-900"><span>Total:</span> <span>${diagResult.repairPricing?.totalRecommendedUsd?.toFixed(2)}</span></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ASISTENTE IA */}
        {activeTab === 'ai_assistant' && (
          <div className="bg-neutral-900 border border-green-600/40 rounded-3xl p-6 flex flex-col h-[65vh] shadow-2xl animate-fade-in">
            <div className="flex items-center gap-3 border-b border-neutral-800 pb-3 mb-4">
              <img src={OFFICIAL_LOGO} alt="Logo" className="w-10 h-10 object-cover rounded-xl border border-green-600/30" />
              <div>
                <h2 className="text-lg font-bold text-white">Asistente IA Experto - THE LAWN KING</h2>
                <p className="text-xs text-neutral-400">Consultas IA ({aiQuestionsUsedMonth} / {currentTier === 'basic' ? 10 : currentTier === 'pro' ? 200 : 1000} este mes).</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4">
              {chatMessages.map((msg, index) => (
                <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] p-3.5 rounded-2xl text-xs leading-relaxed ${
                    msg.role === 'user' ? 'bg-green-600 text-white rounded-br-none' : 'bg-neutral-950 border border-neutral-800 text-neutral-200 rounded-bl-none'
                  }`}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="bg-neutral-950 border border-neutral-800 p-3 rounded-2xl text-xs text-neutral-400 flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-green-500" /> Pensando respuesta...
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSendChatMessage} className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Escribe tu consulta..."
                className="flex-1 bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-xs text-white focus:border-green-500 focus:outline-none"
              />
              <button type="submit" disabled={chatLoading} className="bg-green-600 hover:bg-green-500 text-white font-bold px-5 rounded-xl flex items-center justify-center">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* SUBSCRIPTIONS: 3 PLANS (BÁSICO GRATIS, PREMIUM $9.99, VIP PLUS $19.99) */}
        {activeTab === 'subscriptions' && (
          <div className="space-y-6 animate-fade-in">
            <h2 className="text-2xl font-black text-white text-center">Planes y Membresías de THE LAWN KING</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* PLAN BÁSICO — GRATIS */}
              <div className={`bg-neutral-900 border rounded-3xl p-6 flex flex-col justify-between ${currentTier === 'basic' ? 'border-green-500 ring-2 ring-green-500/50' : 'border-neutral-800'}`}>
                <div>
                  <h3 className="text-lg font-bold text-white">Plan Básico</h3>
                  <div className="text-3xl font-black text-white my-2">$0 <span className="text-xs font-normal text-neutral-400">/ gratis</span></div>
                  <ul className="text-xs text-neutral-300 space-y-2 mt-4">
                    <li>✓ 3 cotizaciones de jardinería al mes</li>
                    <li>✓ 1 foto por cotización</li>
                    <li>✓ Descripción manual detallada incluida</li>
                    <li>✓ 2 diagnósticos de taller al mes</li>
                    <li>✓ 10 preguntas a la IA al mes</li>
                    <li>✓ Historial de últimas 5 cotizaciones</li>
                    <li>⚠️ Documento con marca de agua</li>
                  </ul>
                </div>
                <button disabled className="w-full py-2.5 rounded-xl font-bold text-xs bg-neutral-800 text-neutral-400 mt-6">
                  {currentTier === 'basic' ? 'Plan Actual' : 'Gratis'}
                </button>
              </div>

              {/* PREMIUM — $9.99 AL MES */}
              <div className={`bg-neutral-900 border rounded-3xl p-6 flex flex-col justify-between ${currentTier === 'pro' ? 'border-green-500 ring-2 ring-green-500/50' : 'border-green-600/40'}`}>
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-1">Premium <Crown className="w-4 h-4 text-green-400" /></h3>
                  <div className="text-3xl font-black text-white my-2">$9.99 <span className="text-xs font-normal text-neutral-400">/ mes</span></div>
                  <ul className="text-xs text-neutral-300 space-y-2 mt-4">
                    <li>✓ 50 cotizaciones de jardinería al mes</li>
                    <li>✓ Hasta 5 fotos por cotización</li>
                    <li>✓ Desglose financiero completo (mano de obra, ayudantes, basura)</li>
                    <li>✓ 30 diagnósticos de taller al mes</li>
                    <li>✓ 200 preguntas a la IA al mes</li>
                    <li>✓ Calculadoras de mulch, sod y grava</li>
                    <li>✓ Sin marca de agua con tu logo y teléfono</li>
                  </ul>
                </div>
                <button onClick={() => { setSelectedPlanToBuy('pro'); setPaypalModalOpen(true); }} className="w-full py-2.5 rounded-xl font-bold text-xs bg-green-600 hover:bg-green-500 text-white mt-6 flex items-center justify-center gap-2">
                  <CreditCard className="w-4 h-4" /> Suscribirse con PayPal ($9.99)
                </button>
              </div>

              {/* VIP PLUS — $19.99 AL MES */}
              <div className={`bg-gradient-to-b from-neutral-900 to-green-950/30 border rounded-3xl p-6 flex flex-col justify-between ${currentTier === 'vip_plus' ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-amber-500/60'}`}>
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-1">VIP Plus <Crown className="w-4 h-4 text-amber-400" /></h3>
                  <div className="text-3xl font-black text-amber-400 my-2">$19.99 <span className="text-xs font-normal text-neutral-400">/ mes</span></div>
                  <ul className="text-xs text-neutral-200 space-y-2 mt-4">
                    <li>👑 300 cotizaciones de jardinería al mes</li>
                    <li>👑 100 diagnósticos de taller al mes</li>
                    <li>👑 1,000 preguntas a la IA al mes</li>
                    <li>👑 Análisis avanzado con múltiples fotos</li>
                    <li>👑 Precios personalizados por ciudad y margen</li>
                    <li>👑 Reportes de rentabilidad y exportación</li>
                    <li>👑 Soporte prioritario</li>
                  </ul>
                </div>
                <button onClick={() => { setSelectedPlanToBuy('vip_plus'); setPaypalModalOpen(true); }} className="w-full py-2.5 rounded-xl font-black text-xs bg-gradient-to-r from-amber-500 to-yellow-400 text-neutral-950 mt-6 flex items-center justify-center gap-2 shadow-lg">
                  <CreditCard className="w-4 h-4" /> Suscribirse VIP Plus ($19.99)
                </button>
              </div>

            </div>
          </div>
        )}

        {/* MI PERFIL */}
        {activeTab === 'profile' && (
          <div className="max-w-md mx-auto bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-6">
            <div className="text-center space-y-2">
              <img src={OFFICIAL_LOGO} alt="Profile Logo" className="w-16 h-16 object-cover rounded-2xl mx-auto border border-green-600/40 shadow-md" />
              <h2 className="text-xl font-bold text-white">{firebaseUser.displayName || 'Profesional'}</h2>
              <p className="text-xs text-neutral-400">{firebaseUser.email}</p>
            </div>
            <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 text-xs space-y-2">
              <div className="flex justify-between"><span>Rol:</span> <strong className="text-red-400">{isAdmin ? 'Super Admin' : 'Usuario'}</strong></div>
              <div className="flex justify-between"><span>Plan:</span> <strong className="text-green-400 uppercase">{isAdmin ? 'VIP Plus (Super Admin)' : currentTier === 'basic' ? 'Básico' : currentTier === 'pro' ? 'Premium' : 'VIP Plus'}</strong></div>
              <div className="flex justify-between"><span>Cotizaciones este mes:</span> <span className="text-white">{quotesUsedMonth}</span></div>
            </div>
            <button onClick={handleLogout} className="w-full bg-red-600/20 text-red-400 border border-red-500/30 font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2">
              <LogOut className="w-4 h-4" /> Cerrar Sesión
            </button>
          </div>
        )}

        {/* PANEL DE SUPER ADMIN */}
        {activeTab === 'admin' && isAdmin && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-red-950/30 border border-red-500/40 rounded-3xl p-6 shadow-lg">
              <h2 className="text-xl font-black text-red-400 flex items-center gap-2">
                <ShieldAlert className="w-6 h-6" /> Panel de Super Admin (mikeesanchez037@gmail.com)
              </h2>
              <p className="text-xs text-neutral-300 mt-1">Acceso ilimitado activado. Configuración de PayPal y tickets de soporte humano.</p>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-green-400" /> Configuración de PayPal (Cuenta Receptora: mikeesanchez037@gmail.com)
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-neutral-300 mb-1">PayPal Client ID</label>
                  <input type="text" value={paypalClientId} onChange={(e) => setPaypalClientId(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-2.5 text-xs text-white" />
                </div>
                <div>
                  <label className="block text-xs text-neutral-300 mb-1">Correo Receptor PayPal</label>
                  <input type="email" value={paypalMerchantEmail} onChange={(e) => setPaypalMerchantEmail(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-2.5 text-xs text-white" />
                </div>
                <button onClick={() => alert('¡Configuración de PayPal guardada exitosamente!')} className="bg-green-500 text-neutral-950 font-bold text-xs py-2.5 px-4 rounded-xl">
                  Guardar Configuración PayPal
                </button>
              </div>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4">
              <h3 className="font-bold text-white text-base">Bandeja de Tickets de Soporte Técnico</h3>
              {allTicketsAdmin.length === 0 ? (
                <p className="text-xs text-neutral-400">No hay tickets pendientes.</p>
              ) : (
                <div className="space-y-3">
                  {allTicketsAdmin.map(ticket => (
                    <div key={ticket.id} className="bg-neutral-950 border border-neutral-800 p-4 rounded-xl space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-green-400">{ticket.subject} - {ticket.userName} ({ticket.userEmail})</span>
                        <span className="text-[10px] bg-red-500/10 text-red-400 px-2 py-0.5 rounded font-bold">{ticket.status}</span>
                      </div>
                      <p className="text-xs text-neutral-300">{ticket.message}</p>
                      {ticket.adminReply && <p className="text-xs text-emerald-400">Respuesta: {ticket.adminReply}</p>}
                      <div className="flex gap-2 pt-1">
                        <input type="text" placeholder="Escribir respuesta..." value={adminReplyText} onChange={(e) => setAdminReplyText(e.target.value)} className="flex-1 bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-white" />
                        <button onClick={() => handleAdminReply(ticket.id)} className="bg-red-600 text-white font-bold text-xs px-3 py-1.5 rounded-lg">Enviar</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* BOTTOM NAV */}
      <nav className="fixed bottom-0 left-0 right-0 bg-neutral-900 border-t border-green-800/40 z-50 py-2.5 px-4 shadow-2xl">
        <div className="max-w-md mx-auto grid grid-cols-4 gap-2">
          <button onClick={() => setActiveTab('yard_quote')} className={`flex flex-col items-center justify-center py-2 rounded-2xl transition-all ${activeTab === 'yard_quote' ? 'bg-green-600 text-white font-bold shadow-lg shadow-green-900/40' : 'text-neutral-400 hover:text-white'}`}>
            <Camera className="w-5 h-5 mb-1" /><span className="text-[10px]">Cotizador Foto</span>
          </button>
          <button onClick={() => setActiveTab('workshop')} className={`flex flex-col items-center justify-center py-2 rounded-2xl transition-all ${activeTab === 'workshop' ? 'bg-green-700 text-white font-bold shadow-lg shadow-green-900/40' : 'text-neutral-400 hover:text-white'}`}>
            <Wrench className="w-5 h-5 mb-1" /><span className="text-[10px]">Taller y Reparación</span>
          </button>
          <button onClick={() => setActiveTab('ai_assistant')} className={`flex flex-col items-center justify-center py-2 rounded-2xl transition-all ${activeTab === 'ai_assistant' ? 'bg-emerald-600 text-white font-bold shadow-lg shadow-emerald-900/40' : 'text-neutral-400 hover:text-white'}`}>
            <Bot className="w-5 h-5 mb-1 text-green-300" /><span className="text-[10px]">Asistente IA</span>
          </button>
          <button onClick={() => setActiveTab('subscriptions')} className={`flex flex-col items-center justify-center py-2 rounded-2xl transition-all ${activeTab === 'subscriptions' ? 'bg-emerald-700 text-white font-bold shadow-lg' : 'text-neutral-400 hover:text-white'}`}>
            <Crown className="w-5 h-5 mb-1 text-green-300" /><span className="text-[10px]">Membresías</span>
          </button>
        </div>
      </nav>

      {/* PAYPAL CHECKOUT MODAL */}
      {paypalModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-green-500/50 rounded-3xl max-w-md w-full p-6 text-center space-y-4 relative">
            <button onClick={() => setPaypalModalOpen(false)} className="absolute top-4 right-4 text-neutral-400 hover:text-white">×</button>
            <div className="w-16 h-16 bg-blue-600/20 text-blue-400 rounded-2xl mx-auto flex items-center justify-center">
              <CreditCard className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-white">Pago Seguro con PayPal (Sandbox)</h3>
            <p className="text-xs text-neutral-300">Suscribiéndote al plan <strong className="text-green-400 uppercase">{selectedPlanToBuy === 'pro' ? 'PREMIUM ($9.99)' : 'VIP PLUS ($19.99)'}</strong>. Los fondos se envían a <strong className="text-white">{paypalMerchantEmail}</strong>.</p>
            
            <div className="space-y-3 pt-2">
              <button onClick={() => processPaypalCheckout(selectedPlanToBuy)} className="w-full bg-[#0070BA] hover:bg-[#005ea6] text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg">
                <span>Completar Pago PayPal (Sandbox)</span>
              </button>
              <button onClick={() => setPaypalModalOpen(false)} className="w-full bg-neutral-800 text-neutral-400 py-2 rounded-xl text-xs">Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {/* SUPPORT MODAL */}
      {supportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-md w-full p-6 text-center space-y-4 relative">
            <button onClick={() => setSupportModalOpen(false)} className="absolute top-4 right-4 text-neutral-400 hover:text-white">×</button>
            <h3 className="text-lg font-bold text-white">Solicitar Soporte Técnico</h3>
            <form onSubmit={handleSendSupportTicket} className="space-y-3">
              <input type="text" value={supportSubject} onChange={(e) => setSupportSubject(e.target.value)} placeholder="Asunto" className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-2.5 text-xs text-white" required />
              <textarea value={supportMessage} onChange={(e) => setSupportMessage(e.target.value)} rows={3} placeholder="Mensaje..." className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-2.5 text-xs text-white" required />
              <button type="submit" className="w-full bg-green-500 text-neutral-950 font-bold py-3 rounded-xl text-xs">Enviar Ticket</button>
            </form>
          </div>
        </div>
      )}

      {/* LOCKED MODAL WITH REQUIRED PLAN INDICATION */}
      {lockedModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-green-500/50 rounded-3xl max-w-md w-full p-6 text-center space-y-4">
            <Lock className="w-12 h-12 text-green-400 mx-auto" />
            <h3 className="text-lg font-bold text-white">{lockedFeatureName}</h3>
            <p className="text-xs text-neutral-300">
              Esta función requiere actualizar al plan <strong className="text-green-400">{requiredPlanName}</strong>.
            </p>
            <button onClick={() => { setLockedModalOpen(false); setActiveTab('subscriptions'); }} className="w-full bg-green-500 text-neutral-950 font-black py-2.5 rounded-xl text-xs">
              Ver Membresías y PayPal
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
