import React, { useState, useEffect, useMemo } from 'react';
import { Car, CircleParking, Plus, Trash2, Printer, Search, CheckCircle, Globe, X, AlertTriangle, XCircle, ArrowRight, ArrowLeft, CreditCard, LogOut, LogIn, FileDown } from 'lucide-react';
import { translations } from './i18n';
import { Customer, Payment, Language } from './types';
import { db } from './firebase';
import { collection, onSnapshot, doc, setDoc, deleteDoc, writeBatch, getDocs } from 'firebase/firestore';

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'paid' | 'unpaid' | 'sami' | 'settings'>('paid');
  const [prefilledCustomer, setPrefilledCustomer] = useState('');
  
  const [activeUser, setActiveUser] = useState<'عادل' | 'سامي' | null>(() => {
    return localStorage.getItem('parking_user') as 'عادل' | 'سامي' | null;
  });

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    message: string;
    onConfirm: () => void;
  }>({ isOpen: false, message: '', onConfirm: () => {} });

  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  const t = translations[lang];
  const isRtl = lang === 'ar';

  // Load language from local storage
  useEffect(() => {
    const savedLang = localStorage.getItem('parking_lang') as Language;
    if (savedLang) setLang(savedLang);
  }, []);

  useEffect(() => {
    localStorage.setItem('parking_lang', lang);
  }, [lang]);

  useEffect(() => {
    if (activeUser) {
      localStorage.setItem('parking_user', activeUser);
    } else {
      localStorage.removeItem('parking_user');
    }
  }, [activeUser]);

  // Firestore listeners
  useEffect(() => {
    const unsubCustomers = onSnapshot(collection(db, 'customers'), (snapshot) => {
      const custs: Customer[] = [];
      snapshot.forEach(doc => custs.push({ id: doc.id, ...doc.data() } as Customer));
      setCustomers(custs);
    }, (error) => {
      console.error("Error fetching customers: ", error);
    });

    const unsubPayments = onSnapshot(collection(db, 'payments'), (snapshot) => {
      const pays: Payment[] = [];
      snapshot.forEach(doc => pays.push({ id: doc.id, ...doc.data() } as Payment));
      setPayments(pays);
    }, (error) => {
      console.error("Error fetching payments: ", error);
    });

    return () => {
      unsubCustomers();
      unsubPayments();
    };
  }, []);

  const totalCollected = useMemo(() => {
    return payments.reduce((sum, p) => sum + p.amount, 0);
  }, [payments]);

  const paidCustomerIds = useMemo(() => new Set(payments.map(p => p.customerId)), [payments]);

  const unpaidCustomersList = useMemo(() => {
    let list = customers.filter(c => !paidCustomerIds.has(c.id));
    list.sort((a, b) => a.name.localeCompare(b.name, lang === 'ar' ? 'ar' : 'fr'));
    if (searchQuery) {
      list = list.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    return list;
  }, [customers, paidCustomerIds, searchQuery, lang]);

  const displayPayments = useMemo(() => {
    const enriched = payments.map(p => {
      const customer = customers.find(c => c.id === p.customerId);
      return {
        ...p,
        customerName: customer ? customer.name : p.customerName || 'Unknown'
      };
    });

    // Sort alphabetically by customer name
    enriched.sort((a, b) => a.customerName.localeCompare(b.customerName, lang === 'ar' ? 'ar' : 'fr'));

    if (searchQuery) {
      return enriched.filter(p => p.customerName.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    return enriched;
  }, [payments, customers, searchQuery, lang]);

  const samiPayments = useMemo(() => {
    return displayPayments.filter(p => p.receiverName?.toLowerCase().includes('sami') || p.receiverName?.includes('سامي'));
  }, [displayPayments]);

  const handleResetMonth = async () => {
    setConfirmDialog({
      isOpen: true,
      message: t.confirmReset,
      onConfirm: async () => {
        try {
          const batch = writeBatch(db);
          const paymentsSnapshot = await getDocs(collection(db, 'payments'));
          paymentsSnapshot.forEach((document) => {
            batch.delete(document.ref);
          });
          await batch.commit();
          setActiveTab('unpaid');
        } catch (error) {
          console.error("Error resetting month: ", error);
          setConfirmDialog({
            isOpen: true,
            message: "Error resetting month. Check console.",
            onConfirm: () => {}
          });
        }
      }
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportPDF = () => {
    alert(lang === 'ar' ? 'للحصول على أفضل نتيجة باللغة العربية، يرجى اختيار "حفظ كملف PDF" (Save as PDF) من نافذة الطباعة التي ستظهر الآن.' : 'Pour un meilleur résultat en arabe, veuillez choisir "Enregistrer au format PDF" dans la fenêtre d\'impression.');
    window.print();
  };

  const toggleLang = () => {
    setLang(l => l === 'ar' ? 'fr' : 'ar');
  };

  const openPaymentModal = (customerName = '') => {
    setPrefilledCustomer(customerName);
    setIsPaymentModalOpen(true);
  };

  const deletePayment = async (id: string) => {
    setConfirmDialog({
      isOpen: true,
      message: t.confirmDeletePayment,
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'payments', id));
        } catch (error) {
          console.error("Error deleting payment: ", error);
        }
      }
    });
  };

  const deleteCustomer = async (id: string) => {
    setConfirmDialog({
      isOpen: true,
      message: t.confirmDeleteCustomer,
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'customers', id));
        } catch (error) {
          console.error("Error deleting customer: ", error);
        }
      }
    });
  };

  const unpaidCount = customers.length - paidCustomerIds.size;

  if (!activeUser) {
    return (
      <div 
        className={`min-h-screen flex items-center justify-center font-sans relative ${isRtl ? 'rtl' : 'ltr'}`} 
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Background Image with Overlay */}
        <div 
          className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&q=80&w=2000")' }}
        >
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"></div>
        </div>

        <div className="bg-white/95 backdrop-blur-md p-8 rounded-3xl shadow-2xl text-center max-w-md w-full border border-white/20 relative z-10 m-4">
          <div className="bg-gradient-to-br from-blue-500 to-indigo-600 w-24 h-24 rounded-2xl flex items-center justify-center mx-auto mb-6 text-white shadow-xl shadow-blue-500/30 transform rotate-3 hover:rotate-0 transition-transform duration-300">
            <CircleParking size={48} />
          </div>
          <h1 className="text-3xl font-black text-slate-800 mb-2 tracking-tight">{t.appTitle}</h1>
          <p className="text-slate-500 mb-8 font-medium text-lg">{lang === 'ar' ? 'من يقوم بتسجيل الدخول الآن؟' : 'Qui se connecte maintenant ?'}</p>
          
          <div className="grid grid-cols-1 gap-4">
            <button 
              onClick={() => {
                setActiveUser('سامي');
                if (activeTab === 'settings') setActiveTab('paid');
              }}
              className="flex items-center justify-center gap-4 px-6 py-4 bg-white border-2 border-slate-100 text-slate-700 rounded-2xl hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 transition-all font-bold text-lg group shadow-sm hover:shadow-md"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center group-hover:bg-blue-200 transition-colors group-hover:scale-110 duration-300">
                <span className="text-2xl">👨‍💼</span>
              </div>
              {lang === 'ar' ? 'التسديد من طرف سامي' : 'Paiement par Sami'}
            </button>
            
            <button 
              onClick={() => setActiveUser('عادل')}
              className="flex items-center justify-center gap-4 px-6 py-4 bg-white border-2 border-slate-100 text-slate-700 rounded-2xl hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 transition-all font-bold text-lg group shadow-sm hover:shadow-md"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-200 transition-colors group-hover:scale-110 duration-300">
                <span className="text-2xl">👨‍💻</span>
              </div>
              {lang === 'ar' ? 'التسديد من طرف عادل' : 'Paiement par Adel'}
            </button>
          </div>
          
          <div className="mt-8 pt-6 border-t border-slate-200/60">
            <button 
              onClick={toggleLang}
              className="flex items-center justify-center gap-2 mx-auto text-slate-500 hover:text-slate-800 transition-colors font-medium bg-slate-100 hover:bg-slate-200 px-4 py-2 rounded-full"
            >
              <Globe size={18} />
              {lang === 'ar' ? 'Français' : 'العربية'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-slate-50 text-slate-900 font-sans ${isRtl ? 'rtl' : 'ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header */}
      <header className="bg-white shadow-sm no-print sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-1.5 rounded-lg text-white">
              <CircleParking size={20} />
            </div>
            <h1 className="text-lg font-bold text-slate-800 hidden sm:block">{t.appTitle}</h1>
            <Car className="text-slate-400 ml-1 hidden sm:block" size={18} />
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-2 mr-2 bg-slate-100 px-3 py-1.5 rounded-full">
              <span className="text-sm font-bold text-slate-700">
                {activeUser === 'سامي' ? '👨‍💼 سامي' : '👨‍💻 عادل'}
              </span>
            </div>
            <button 
              onClick={toggleLang}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md hover:bg-slate-100 transition-colors text-sm font-medium text-slate-600"
            >
              <Globe size={16} />
              <span className="hidden sm:inline">{lang === 'ar' ? 'Français' : 'العربية'}</span>
            </button>
            <button 
              onClick={() => setActiveUser(null)}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-red-600 hover:bg-red-50 transition-colors text-sm font-medium"
              title={lang === 'ar' ? 'تغيير المستخدم' : 'Changer d\'utilisateur'}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Decorative Banner */}
      <div className="h-32 sm:h-48 w-full bg-cover bg-center relative no-print" style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&q=80&w=2000")' }}>
        <div className="absolute inset-0 bg-gradient-to-t from-slate-50 to-slate-900/40"></div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 -mt-16 sm:-mt-24 relative z-10">
        {/* Alert for unpaid customers */}
        {unpaidCount > 0 && (
          <div className="mb-4 bg-amber-50 border-l-4 border-amber-500 p-3 rounded-r-lg shadow-sm flex items-center justify-between no-print" style={{ borderLeftWidth: isRtl ? 0 : '4px', borderRightWidth: isRtl ? '4px' : 0, borderRightColor: isRtl ? '#f59e0b' : 'transparent' }}>
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-amber-500" size={20} />
              <p className="text-amber-800 font-medium text-sm">
                {t.unpaidAlert.replace('{count}', unpaidCount.toString())}
              </p>
            </div>
            <button 
              onClick={() => setActiveTab('unpaid')}
              className="flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-900 bg-amber-100 px-2 py-1 rounded-md transition-colors"
            >
              {t.viewUnpaidList}
              {isRtl ? <ArrowLeft size={14} /> : <ArrowRight size={14} />}
            </button>
          </div>
        )}

        {/* Dashboard Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8 no-print">
          <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-lg border border-white/40 p-6 flex flex-col items-center justify-center text-center relative overflow-hidden group hover:shadow-xl transition-all hover:-translate-y-1">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-emerald-100 to-transparent rounded-bl-full -z-10 group-hover:scale-110 transition-transform duration-500"></div>
            <h2 className="text-sm font-bold text-slate-500 mb-2 uppercase tracking-wider">{t.totalCollected}</h2>
            <div className="text-4xl font-black text-emerald-600 tracking-tight drop-shadow-sm">
              {totalCollected.toLocaleString()} <span className="text-lg font-bold text-emerald-400">DZD</span>
            </div>
          </div>
          <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-lg border border-white/40 p-6 flex flex-col items-center justify-center text-center relative overflow-hidden group hover:shadow-xl transition-all hover:-translate-y-1">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-blue-100 to-transparent rounded-bl-full -z-10 group-hover:scale-110 transition-transform duration-500"></div>
            <h2 className="text-sm font-bold text-slate-500 mb-2 uppercase tracking-wider">{t.totalPaidCustomers}</h2>
            <div className="text-4xl font-black text-blue-600 tracking-tight drop-shadow-sm">
              {payments.length} <span className="text-lg font-bold text-slate-300">/ {customers.length}</span>
            </div>
          </div>
          <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-lg border border-white/40 p-6 flex flex-col items-center justify-center text-center relative overflow-hidden group hover:shadow-xl transition-all hover:-translate-y-1">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-amber-100 to-transparent rounded-bl-full -z-10 group-hover:scale-110 transition-transform duration-500"></div>
            <h2 className="text-sm font-bold text-slate-500 mb-2 uppercase tracking-wider">{t.unpaidCustomers}</h2>
            <div className="text-4xl font-black text-amber-500 tracking-tight drop-shadow-sm">
              {unpaidCount}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 mb-8 no-print bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <button 
            onClick={() => openPaymentModal()}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-all font-bold shadow-sm hover:shadow-md hover:-translate-y-0.5"
          >
            <CreditCard size={18} />
            {t.newPayment}
          </button>
          <button 
            onClick={() => setIsCustomerModalOpen(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-white border-2 border-slate-200 text-slate-700 rounded-xl hover:border-blue-500 hover:text-blue-600 transition-all font-bold shadow-sm hover:shadow-md hover:-translate-y-0.5"
          >
            <Plus size={18} />
            {t.registerCustomer}
          </button>
          <div className="flex-grow"></div>
          <div className="flex gap-2">
            <button 
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border-2 border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 transition-all font-bold shadow-sm"
              title={t.print}
            >
              <Printer size={18} />
              <span className="hidden sm:inline">{t.print}</span>
            </button>
            <button 
              onClick={handleExportPDF}
              disabled={isGeneratingPDF}
              className={`flex items-center gap-2 px-4 py-2.5 bg-white border-2 border-slate-200 text-slate-700 rounded-xl transition-all font-bold shadow-sm ${isGeneratingPDF ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-50'}`}
              title={t.exportPdf}
            >
              {isGeneratingPDF ? (
                <div className="w-5 h-5 border-2 border-slate-500 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <FileDown size={18} />
              )}
              <span className="hidden sm:inline">{isGeneratingPDF ? (lang === 'ar' ? 'جاري التحميل...' : 'Chargement...') : t.exportPdf}</span>
            </button>
            {activeUser === 'عادل' && (
              <button 
                onClick={handleResetMonth}
                className="flex items-center gap-2 px-4 py-2.5 bg-red-50 text-red-600 border-2 border-red-100 rounded-xl hover:bg-red-100 hover:border-red-200 transition-all font-bold shadow-sm ml-2"
                title={t.resetMonth}
              >
                <Trash2 size={18} />
                <span className="hidden sm:inline">{t.resetMonth}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 no-print">
          <div className="flex bg-slate-200 p-1 rounded-lg inline-flex overflow-x-auto">
            <button
              onClick={() => setActiveTab('paid')}
              className={`px-4 py-1.5 rounded-md font-medium text-sm whitespace-nowrap transition-all ${activeTab === 'paid' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t.paidCustomersTab} ({payments.length})
            </button>
            <button
              onClick={() => setActiveTab('unpaid')}
              className={`px-4 py-1.5 rounded-md font-medium text-sm whitespace-nowrap transition-all ${activeTab === 'unpaid' ? 'bg-white text-amber-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t.unpaidCustomersTab} ({unpaidCount})
            </button>
            <button
              onClick={() => setActiveTab('sami')}
              className={`px-4 py-1.5 rounded-md font-medium text-sm whitespace-nowrap transition-all ${activeTab === 'sami' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t.samiTab} ({samiPayments.length})
            </button>
            {activeUser === 'عادل' && (
              <button
                onClick={() => setActiveTab('settings')}
                className={`px-4 py-1.5 rounded-md font-medium text-sm whitespace-nowrap transition-all ${activeTab === 'settings' ? 'bg-white text-purple-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {t.settingsTab}
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-72">
            <div className="absolute inset-y-0 flex items-center pointer-events-none" style={{ [isRtl ? 'right' : 'left']: '0.75rem' }}>
              <Search className="text-slate-400" size={16} />
            </div>
            <input
              type="text"
              placeholder={t.searchCustomer}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none ${isRtl ? 'pr-9 pl-3' : ''}`}
            />
          </div>
        </div>

        <div id="printable-area">
          {/* Print Header (Only visible when printing) */}
          <div className="hidden print-only mb-6 text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <CircleParking size={24} className="text-slate-800" />
              <h1 className="text-xl font-bold">{t.appTitle}</h1>
            </div>
            <h2 className="text-lg font-bold mb-3 text-slate-700">
              {activeTab === 'paid' ? t.reportPaidTitle : activeTab === 'unpaid' ? t.reportUnpaidTitle : t.reportSamiTitle}
            </h2>
            
            {(activeTab === 'paid' || activeTab === 'sami') && (
              <div className="flex justify-center gap-6 mb-4 text-sm">
                <p>{t.totalCollected}: <strong>{(activeTab === 'paid' ? totalCollected : samiPayments.reduce((sum, p) => sum + p.amount, 0)).toLocaleString()} DZD</strong></p>
                <p>{t.totalPaidCustomers}: <strong>{activeTab === 'paid' ? payments.length : samiPayments.length}</strong></p>
              </div>
            )}
            {activeTab === 'unpaid' && (
              <div className="flex justify-center gap-6 mb-4 text-sm">
                <p>{t.unpaidCustomers}: <strong>{unpaidCount}</strong></p>
              </div>
            )}
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse print-table text-sm" dir={isRtl ? 'rtl' : 'ltr'}>
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100">
                  <th className={`px-5 py-4 font-bold text-slate-600 uppercase tracking-wider text-xs ${isRtl ? 'text-right' : 'text-left'}`}>{t.customerName}</th>
                  {(activeTab === 'paid' || activeTab === 'sami') && (
                    <>
                      <th className={`px-5 py-4 font-bold text-slate-600 uppercase tracking-wider text-xs ${isRtl ? 'text-right' : 'text-left'}`}>{t.amount}</th>
                      <th className={`px-5 py-4 font-bold text-slate-600 uppercase tracking-wider text-xs ${isRtl ? 'text-right' : 'text-left'}`}>{t.date}</th>
                      <th className={`px-5 py-4 font-bold text-slate-600 uppercase tracking-wider text-xs ${isRtl ? 'text-right' : 'text-left'}`}>{t.receiver}</th>
                      <th className={`px-5 py-4 font-bold text-slate-600 uppercase tracking-wider text-xs ${isRtl ? 'text-right' : 'text-left'}`}>{t.status}</th>
                    </>
                  )}
                  {activeTab === 'unpaid' && (
                    <th className={`px-5 py-4 font-bold text-slate-600 uppercase tracking-wider text-xs ${isRtl ? 'text-right' : 'text-left'}`}>{t.status}</th>
                  )}
                  {activeTab === 'settings' && (
                    <th className={`px-5 py-4 font-bold text-slate-600 uppercase tracking-wider text-xs ${isRtl ? 'text-right' : 'text-left'}`}>{t.status}</th>
                  )}
                  <th className={`px-5 py-4 font-bold text-slate-600 uppercase tracking-wider text-xs no-print ${isRtl ? 'text-right' : 'text-left'}`}>{t.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeTab === 'paid' || activeTab === 'sami' ? (
                  (activeTab === 'paid' ? displayPayments : samiPayments).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-400 font-medium">
                        {t.noCustomers}
                      </td>
                    </tr>
                  ) : (
                    (activeTab === 'paid' ? displayPayments : samiPayments).map((payment) => (
                      <tr key={payment.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="px-5 py-3.5 font-bold text-slate-800">{payment.customerName}</td>
                        <td className="px-5 py-3.5 text-slate-600 font-bold">{payment.amount.toLocaleString()} DZD</td>
                        <td className="px-5 py-3.5 text-slate-500 text-xs font-medium">{new Date(payment.date).toLocaleDateString(isRtl ? 'ar-DZ' : 'fr-FR')}</td>
                        <td className="px-5 py-3.5 text-slate-500 text-xs font-bold">
                          <span className="bg-slate-100 px-2 py-1 rounded-md">{payment.receiverName || '-'}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
                            <CheckCircle size={12} />
                            {t.paidGreen}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 no-print flex gap-1">
                          {activeUser === 'عادل' && (
                            <button
                              onClick={() => deletePayment(payment.id)}
                              className="text-red-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                              title={t.deletePayment}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )
                ) : activeTab === 'unpaid' ? (
                  unpaidCustomersList.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-8 text-center text-slate-400 font-medium">
                        {t.noCustomers}
                      </td>
                    </tr>
                  ) : (
                    unpaidCustomersList.map((customer) => (
                      <tr key={customer.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="px-5 py-3.5 font-bold text-slate-800">{customer.name}</td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700">
                            <XCircle size={12} />
                            {t.unpaid}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 no-print flex gap-2">
                          <button
                            onClick={() => openPaymentModal(customer.name)}
                            className="flex items-center gap-1.5 text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition-colors text-xs font-bold"
                          >
                            <CreditCard size={14} />
                            {t.quickPay}
                          </button>
                          {activeUser === 'عادل' && (
                            <button
                              onClick={() => deleteCustomer(customer.id)}
                              className="text-red-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                              title={t.deleteCustomer}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )
                ) : (
                  customers.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-8 text-center text-slate-400 font-medium">
                        {t.noCustomers}
                      </td>
                    </tr>
                  ) : (
                    customers.map((customer) => {
                      const isPaid = paidCustomerIds.has(customer.id);
                      return (
                        <tr key={customer.id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-5 py-3.5 font-bold text-slate-800">{customer.name}</td>
                          <td className="px-5 py-3.5">
                            {isPaid ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
                                <CheckCircle size={12} />
                                {t.paidGreen}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700">
                                <XCircle size={12} />
                                {t.unpaid}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 no-print flex gap-2">
                            {activeUser === 'عادل' && (
                              <button
                                onClick={() => deleteCustomer(customer.id)}
                                className="flex items-center gap-1.5 text-white bg-red-500 hover:bg-red-600 px-3 py-1.5 rounded-lg transition-colors text-xs font-bold shadow-sm"
                                title={t.deleteCustomer}
                              >
                                <Trash2 size={14} />
                                {lang === 'ar' ? 'حذف نهائي' : 'Supprimer'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </main>

      {/* Modals */}
      {isPaymentModalOpen && (
        <PaymentModal 
          onClose={() => setIsPaymentModalOpen(false)} 
          customers={customers}
          initialCustomerName={prefilledCustomer}
          onSave={async (payment) => {
            try {
              await setDoc(doc(db, 'payments', payment.id), payment);
              setIsPaymentModalOpen(false);
              setActiveTab('paid');
            } catch (error) {
              console.error("Error saving payment: ", error);
            }
          }}
          onAddCustomer={async (customer) => {
            try {
              await setDoc(doc(db, 'customers', customer.id), customer);
            } catch (error) {
              console.error("Error adding customer: ", error);
            }
          }}
          lang={lang}
          activeUser={activeUser}
        />
      )}

      {isCustomerModalOpen && (
        <CustomerModal 
          onClose={() => setIsCustomerModalOpen(false)} 
          onSave={async (newCustomers) => {
            try {
              const batch = writeBatch(db);
              newCustomers.forEach(c => {
                const docRef = doc(db, 'customers', c.id);
                batch.set(docRef, c);
              });
              await batch.commit();
              setIsCustomerModalOpen(false);
            } catch (error) {
              console.error("Error saving customers: ", error);
            }
          }}
          lang={lang}
        />
      )}

      {confirmDialog.isOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden" dir={isRtl ? 'rtl' : 'ltr'}>
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <AlertTriangle size={18} className="text-amber-500" />
                {t.confirmReset.split('?')[0]}
              </h3>
              <button 
                onClick={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 text-slate-700 text-sm">
              {confirmDialog.message}
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button 
                onClick={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
                className="px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-200 rounded-lg transition-colors font-medium"
              >
                {t.cancel}
              </button>
              <button 
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog({ ...confirmDialog, isOpen: false });
                }}
                className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
              >
                {t.confirmAction}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Payment Modal Component
function PaymentModal({ 
  onClose, 
  customers, 
  initialCustomerName,
  onSave,
  onAddCustomer,
  lang,
  activeUser
}: { 
  onClose: () => void, 
  customers: Customer[], 
  initialCustomerName: string,
  onSave: (p: Payment) => Promise<void>, 
  onAddCustomer: (c: Customer) => Promise<void>,
  lang: Language,
  activeUser: string
}) {
  const t = translations[lang];
  const isRtl = lang === 'ar';
  
  const [inputValue, setInputValue] = useState(initialCustomerName || '');
  const [amount, setAmount] = useState(1000);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const filteredCustomers = useMemo(() => {
    if (inputValue.length < 1) return [];
    return customers.filter(c => c.name.toLowerCase().includes(inputValue.toLowerCase()));
  }, [inputValue, customers]);

  const handleSave = async () => {
    if (!inputValue.trim() || isSaving) return;
    
    const paymentAmount = Number(amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      // Don't save if amount is invalid
      return;
    }

    setIsSaving(true);

    let customerId = '';
    const customerName = inputValue.trim();
    if (customerName.length >= 100) {
      setIsSaving(false);
      return;
    }
    const existingCustomer = customers.find(c => c.name.toLowerCase() === customerName.toLowerCase());
    
    if (existingCustomer) {
      customerId = existingCustomer.id;
    } else {
      // Create new customer on the fly
      const newCustomer: Customer = {
        id: crypto.randomUUID(),
        name: customerName,
        createdAt: new Date().toISOString()
      };
      await onAddCustomer(newCustomer);
      customerId = newCustomer.id;
    }

    const newPayment: Payment = {
      id: crypto.randomUUID(),
      customerId,
      customerName,
      amount: paymentAmount,
      date: new Date().toISOString(),
      receiverId: 'public-user',
      receiverName: activeUser
    };

    await onSave(newPayment);
    setIsSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
        <div className="flex justify-between items-center p-3 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-800">{t.newPayment}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X size={18} />
          </button>
        </div>
        <div className="p-4 space-y-3">
          <div className="relative">
            <label className="block text-xs font-medium text-slate-700 mb-1">{t.customerName}</label>
            <input
              type="text"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                setShowDropdown(true);
              }}
              onFocus={() => setShowDropdown(true)}
              onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
              placeholder={t.selectCustomer}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none font-medium"
              autoFocus
            />
            
            {/* Autocomplete Dropdown */}
            {showDropdown && filteredCustomers.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                {filteredCustomers.map(c => (
                  <div 
                    key={c.id}
                    className="px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer text-slate-800 font-medium"
                    onClick={() => {
                      setInputValue(c.name);
                      setShowDropdown(false);
                    }}
                  >
                    {c.name}
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t.amount}</label>
            <div className="relative">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className={`w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none font-bold text-base ${isRtl ? 'pl-12' : 'pr-12'}`}
              />
              <div className={`absolute inset-y-0 flex items-center pointer-events-none text-slate-500 text-sm font-medium ${isRtl ? 'left-3' : 'right-3'}`}>
                DZD
              </div>
            </div>
          </div>
        </div>
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button 
            onClick={onClose}
            className="px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-200 rounded-lg transition-colors font-medium"
          >
            {t.cancel}
          </button>
          <button 
            onClick={handleSave}
            disabled={!inputValue.trim() || isSaving}
            className="px-3 py-1.5 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            <CheckCircle size={16} />
            {isSaving ? '...' : t.save}
          </button>
        </div>
      </div>
    </div>
  );
}

// Customer Modal Component
function CustomerModal({ 
  onClose, 
  onSave, 
  lang 
}: { 
  onClose: () => void, 
  onSave: (c: Customer[]) => Promise<void>, 
  lang: Language 
}) {
  const t = translations[lang];
  const isRtl = lang === 'ar';
  const [names, setNames] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!names.trim() || isSaving) return;
    setIsSaving(true);
    
    // Split by newline or comma and filter out empty or too long names
    const nameArray = names.split(/[\n,]+/)
      .map(n => n.trim())
      .filter(n => n.length > 0 && n.length < 100);
      
    if (nameArray.length === 0) {
      setIsSaving(false);
      return;
    }
    
    const newCustomers: Customer[] = nameArray.map(name => ({
      id: crypto.randomUUID(),
      name,
      createdAt: new Date().toISOString()
    }));

    await onSave(newCustomers);
    setIsSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
        <div className="flex justify-between items-center p-3 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-800">{t.registerCustomer}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X size={18} />
          </button>
        </div>
        <div className="p-4">
          <label className="block text-xs font-medium text-slate-700 mb-1">{t.customerName}</label>
          <p className="text-[10px] text-slate-500 mb-2">{t.bulkRegisterHint}</p>
          <textarea
            value={names}
            onChange={(e) => setNames(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none min-h-[100px] font-medium leading-relaxed"
            placeholder={isRtl ? "أحمد\nمحمد\nعلي..." : "Ahmed\nMohamed\nAli..."}
            autoFocus
          />
        </div>
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button 
            onClick={onClose}
            className="px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-200 rounded-lg transition-colors font-medium"
          >
            {t.cancel}
          </button>
          <button 
            onClick={handleSave}
            disabled={!names.trim() || isSaving}
            className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? '...' : t.save}
          </button>
        </div>
      </div>
    </div>
  );
}
