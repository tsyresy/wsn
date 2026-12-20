import React from 'react';
import ReactDOM from 'react-dom/client';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import App from './App';
import './styles.css';
const theme = createTheme({
 palette: {mode:'dark',primary:{main:'#f77127',contrastText:'#081f2c'},secondary:{main:'#69c4ce'},background:{default:'#081f2c',paper:'#102f3e'},text:{primary:'#f8f0db',secondary:'#abc2cb'},divider:'rgba(183,218,230,.15)'},
 typography:{fontFamily:'"Avenir Next", "Segoe UI", sans-serif',button:{textTransform:'none',fontWeight:650},h4:{fontWeight:700},h5:{fontWeight:650}},
 shape:{borderRadius:14},
 components:{MuiButton:{styleOverrides:{root:{borderRadius:12,padding:'10px 18px',boxShadow:'none'}}},MuiTextField:{defaultProps:{fullWidth:true,size:'small'}},MuiOutlinedInput:{styleOverrides:{root:{background:'rgba(4,23,33,.25)'},input:{paddingTop:14,paddingBottom:14}}},MuiDialog:{styleOverrides:{paper:{backgroundImage:'none',border:'1px solid rgba(183,218,230,.18)'}}},MuiChip:{styleOverrides:{root:{fontWeight:600}}}}
});
// Lors du retour WebPay intégré, laisser le tableau de bord parent vérifier la commande.
const callback = new URLSearchParams(location.search);
if (window.parent !== window && location.pathname === '/connexion' && /^[a-f0-9]{24}$/.test(callback.get('order') || '')) {
  document.getElementById('root')!.textContent = 'Retour à Woosensi…';
  // Signal sans jeton, identifiant ou résultat de paiement.
  window.parent.postMessage({type:'woosensi-webpay-return',cancel:callback.get('cancel')==='1'}, '*');
} else ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><ThemeProvider theme={theme}><CssBaseline/><App/></ThemeProvider></React.StrictMode>);
