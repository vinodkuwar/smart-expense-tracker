import { useEffect, useState } from 'react'
import { PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { LayoutDashboard, ReceiptText, Tags, Wallet, ChartNoAxesCombined, LogOut, Plus, Search, Trash2, Pencil, Upload } from 'lucide-react'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '')
type Category = { id:string; name:string; color:string }
type TxType = 'INCOME'|'EXPENSE'
type Tx = { id:string; description:string; amount:string|number; date:string; type:TxType; currency:string; categoryId:string; category:Category }

async function api(path:string, options:RequestInit={}) {
  const token=localStorage.getItem('set-token')
  let res:Response
  try {
    res=await fetch(API+path,{...options,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{ }),...options.headers}})
  } catch {
    throw new Error(`Unable to reach the API at ${API}. Check that the backend is running.`)
  }
  const data=await res.json()
  if(!res.ok) throw new Error(data.error||'Request failed')
  return data
}

export default function App(){
  const [token,setToken]=useState(localStorage.getItem('set-token'))
  const [page,setPage]=useState('Dashboard')
  const [user,setUser]=useState<any>(null)
  const [tx,setTx]=useState<Tx[]>([])
  const [cats,setCats]=useState<Category[]>([])
  const [report,setReport]=useState<any>(null)
  const [budgets,setBudgets]=useState<any[]>([])
  const [notice,setNotice]=useState('')
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  const [search,setSearch]=useState('')
  const [type,setType]=useState('')
  const [from,setFrom]=useState('')
  const [to,setTo]=useState('')
  const [modal,setModal]=useState(false)
  const [edit,setEdit]=useState<Tx|null>(null)

  const notify=(message:string,isError=false)=>{if(isError)setError(message);else setNotice(message);setTimeout(()=>{setError('');setNotice('')},4000)}
  async function load(){
    setLoading(true)
    try{
      const params=new URLSearchParams()
      if(search)params.set('search',search);if(type)params.set('type',type);if(from)params.set('from',from);if(to)params.set('to',to)
      const [transactions,categories,reports,budgetData]=await Promise.all([
        api('/api/transactions'+(params.toString()?`?${params}`:'')),api('/api/categories'),api('/api/reports'),api('/api/budgets')
      ])
      setTx(transactions.transactions||[]);setCats(categories.categories||[]);setReport(reports);setBudgets(budgetData.budgets||[])
    }catch(e:any){notify(e.message,true)}finally{setLoading(false)}
  }
  useEffect(()=>{if(token){api('/api/auth/me').then(d=>setUser(d.user)).catch(()=>logout());load()}},[token])
  useEffect(()=>{if(token)load()},[search,type,from,to])
  function logout(){localStorage.removeItem('set-token');setToken(null)}

  if(!token)return <Auth error={error} onAuth={(t,u)=>{localStorage.setItem('set-token',t);setToken(t);setUser(u)}} notify={notify}/>

  const nav=[['Dashboard',LayoutDashboard],['Transactions',ReceiptText],['Categories',Tags],['Budgets',Wallet],['Reports',ChartNoAxesCombined]]
  return <div className="app-shell">
    <aside>
      <div className="brand"><span>SE</span><strong>Smart Expense</strong></div>
      <nav>{nav.map(([name,Icon]:any)=><button key={name} className={page===name?'active':''} onClick={()=>setPage(name)}><Icon size={19}/>{name}</button>)}</nav>
      <button className="logout" onClick={logout}><LogOut size={18}/>Logout</button>
    </aside>
    <main>
      <header><div><p>Welcome back</p><h1>{user?.name||'Your account'}</h1></div><button className="primary" onClick={()=>{setEdit(null);setModal(true)}}><Plus size={18}/>Add transaction</button></header>
      {notice&&<div className="toast success">{notice}</div>}{error&&<div className="toast danger">{error}</div>}
      {loading&&<div className="loading">Loading your expense data…</div>}
      {page==='Dashboard'&&<Dashboard report={report} budgets={budgets} tx={tx} add={()=>{setEdit(null);setModal(true)}}/>}
      {page==='Transactions'&&<Transactions tx={tx} search={search} setSearch={setSearch} type={type} setType={setType} from={from} setFrom={setFrom} to={to} setTo={setTo} edit={(item:Tx)=>{setEdit(item);setModal(true)}} reload={load} notify={notify}/>}
      {page==='Categories'&&<Categories cats={cats} reload={load} notify={notify}/>}
      {page==='Budgets'&&<Budgets cats={cats} report={report} reload={load} notify={notify}/>}
      {page==='Reports'&&<Reports report={report}/>}
    </main>
    {modal&&<TransactionModal tx={edit} cats={cats} close={()=>setModal(false)} saved={()=>{setModal(false);notify(edit?'Transaction updated':'Transaction added');load()}} notify={notify}/>}
  </div>
}

function Auth({onAuth,notify,error}:{onAuth:(t:string,u:any)=>void;notify:(m:string,e?:boolean)=>void;error:string}){
  const [register,setRegister]=useState(false),[busy,setBusy]=useState(false)
  const [form,setForm]=useState({name:'',email:'',password:''})
  async function submit(e:any){e.preventDefault();setBusy(true);try{const body=register?form:{email:form.email,password:form.password};const d=await api(`/api/auth/${register?'register':'login'}`,{method:'POST',body:JSON.stringify(body)});onAuth(d.token,d.user);notify(register?'Account created':'Welcome back')}catch(e:any){notify(e.message,true)}finally{setBusy(false)}}
  return <div className="auth-page"><div className="auth-card"><div className="brand auth-brand"><span>SE</span><strong>Smart Expense</strong></div><h1>{register?'Create account':'Welcome back'}</h1><p>{register?'Start tracking smarter today':'Sign in to manage your finances'}</p>
    {error&&<div className="toast danger" role="alert" aria-live="assertive">{error}</div>}
    <form onSubmit={submit}>{register&&<label>Full name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>}<label>Email<input type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Password<input type="password" required minLength={8} value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label><button className="primary wide" disabled={busy}>{busy?'Please wait':register?'Create account':'Sign in'}</button></form>
    <button className="link" onClick={()=>setRegister(!register)}>{register?'Already have an account? Sign in':'New here? Create account'}</button>
  </div></div>
}

function Stat({title,value,color}:{title:string;value:string;color:string}){return <div className="card stat"><div><p>{title}</p><h2>{value}</h2></div><span className={`dot ${color}`}/></div>}
function Empty({text}:{text:string}){return <div className="empty">{text}</div>}

function Dashboard({report,budgets,tx,add}:{report:any;budgets:any[];tx:Tx[];add:()=>void}){
  return <>
    <section className="stats"><Stat title="Total income" value={`$${(report?.income||0).toLocaleString()}`} color="green"/><Stat title="Total expenses" value={`$${(report?.expenses||0).toLocaleString()}`} color="red"/><Stat title="Balance" value={`$${(report?.balance||0).toLocaleString()}`} color="blue"/><Stat title="Active budgets" value={String(budgets.length)} color="purple"/></section>
    <section className="grid-2">
      <div className="card"><h3>Cash flow</h3>{report?.cashFlow?.length?<ResponsiveContainer width="100%" height={260}><LineChart data={report.cashFlow}><XAxis dataKey="date" hide/><YAxis/><Tooltip/><Line dataKey="income" stroke="#10b981" strokeWidth={3}/><Line dataKey="expense" stroke="#ef4444" strokeWidth={3}/></LineChart></ResponsiveContainer>:<Empty text="No cash-flow data"/>}</div>
      <div className="card"><h3>Expenses by category</h3>{report?.categoryExpenses?.length?<ResponsiveContainer width="100%" height={260}><PieChart><Pie data={report.categoryExpenses} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95}>{report.categoryExpenses.map((_:any,i:number)=><Cell key={i} fill={['#6366f1','#f97316','#22c55e','#ec4899','#eab308'][i%5]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer>:<Empty text="No expense data"/>}</div>
    </section>
    <div className="card"><h3>Recent transactions</h3>{tx.length?<TxTable rows={tx.slice(0,5)}/>:<Empty text="Add your first transaction"/>}</div>
  </>
}

function TxTable({rows,actions}:{rows:Tx[];actions?:any}){
  return <div className="table-wrap"><table><thead><tr><th>Description</th><th>Category</th><th>Date</th><th>Type</th><th className="right">Amount</th>{actions&&<th/>}</tr></thead><tbody>{rows.map(t=><tr key={t.id}><td><strong>{t.description}</strong></td><td><span className="category-pill"><i style={{background:t.category?.color}}/> {t.category?.name}</span></td><td>{new Date(t.date).toLocaleDateString()}</td><td><span className={`badge ${t.type.toLowerCase()}`}>{t.type}</span></td><td className={`right amount ${t.type.toLowerCase()}`}>{t.type==='INCOME'?'+':'-'}${Number(t.amount).toLocaleString()}</td>{actions&&<td><button title="Edit" onClick={()=>actions.edit(t)}><Pencil size={16}/></button><button title="Delete" onClick={()=>actions.remove(t)}><Trash2 size={16}/></button></td>}</tr>)}</tbody></table></div>
}

function Transactions(p:any){
  async function remove(t:Tx){if(confirm('Delete this transaction?')){try{await api(`/api/transactions/${t.id}`,{method:'DELETE'});p.notify('Transaction deleted');p.reload()}catch(e:any){p.notify(e.message,true)}}}
  async function importCsv(e:any){const file=e.target.files?.[0];if(!file)return;try{const d=await api('/api/transactions/import',{method:'POST',body:JSON.stringify({csv:await file.text()})});p.notify(`Imported ${d.imported}; rejected ${d.rejected}`)}catch(e:any){p.notify(e.message,true)}}
  return <><div className="page-title"><div><p>Manage</p><h1>Transactions</h1></div></div><div className="filters"><div className="search"><Search size={18}/><input placeholder="Search" value={p.search} onChange={e=>p.setSearch(e.target.value)}/></div><select value={p.type} onChange={e=>p.setType(e.target.value)}><option value="">All types</option><option>INCOME</option><option>EXPENSE</option></select><input type="date" value={p.from} onChange={e=>p.setFrom(e.target.value)}/><input type="date" value={p.to} onChange={e=>p.setTo(e.target.value)}/><label className="import-button"><Upload size={17}/>Import CSV<input type="file" accept=".csv" onChange={importCsv}/></label></div><div className="card">{p.tx.length?<TxTable rows={p.tx} actions={{edit:p.edit,remove}}/>:<Empty text="No transactions match your filters"/>}</div></>
}

function Categories({cats,reload,notify}:{cats:Category[];reload:()=>void;notify:(m:string,e?:boolean)=>void}){
  const [name,setName]=useState('')
  async function add(e:any){e.preventDefault();try{await api('/api/categories',{method:'POST',body:JSON.stringify({name})});setName('');notify('Category created');reload()}catch(e:any){notify(e.message,true)}}
  return <><div className="page-title"><h1>Categories</h1></div><div className="grid-2"><div className="card"><h3>Add category</h3><form className="inline-form" onSubmit={add}><input required value={name} onChange={e=>setName(e.target.value)} placeholder="Category name"/><button className="primary">Add</button></form></div><div className="card"><h3>Your categories</h3><div className="category-grid">{cats.map(c=><span className="category-chip" key={c.id}><i style={{background:c.color}}/>{c.name}</span>)}</div></div></div></>
}

function Budgets({cats,report,reload,notify}:{cats:Category[];report:any;reload:()=>void;notify:(m:string,e?:boolean)=>void}){
  const [categoryId,setCategoryId]=useState(''),[amount,setAmount]=useState('')
  async function save(e:any){e.preventDefault();try{const d=new Date();await api('/api/budgets',{method:'POST',body:JSON.stringify({categoryId,amount:Number(amount),month:d.getUTCMonth()+1,year:d.getUTCFullYear()})});notify('Budget saved');reload()}catch(e:any){notify(e.message,true)}}
  return <><div className="page-title"><h1>Monthly budgets</h1></div><div className="grid-2"><div className="card"><h3>Set budget</h3><form className="stack" onSubmit={save}><select required value={categoryId} onChange={e=>setCategoryId(e.target.value)}><option value="">Category</option>{cats.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select><input required type="number" min=".01" step=".01" placeholder="Monthly limit" value={amount} onChange={e=>setAmount(e.target.value)}/><button className="primary">Save budget</button></form></div><div className="card"><h3>Usage</h3>{report?.budgetStatus?.length?report.budgetStatus.map((b:any)=><div className="budget-row" key={b.category}><div><strong>{b.category}</strong><span>${b.used} of ${b.limit}</span></div><div className="progress"><i className={b.warning?'warning':''} style={{width:`${Math.min(100,b.limit?b.used/b.limit*100:0)}%`}}/></div></div>):<Empty text="No budgets set"/>}</div></div></>
}

function Reports({report}:{report:any}){
  return <><div className="page-title"><h1>Reports</h1></div><div className="grid-2"><div className="card"><h3>Income vs expenses</h3><ResponsiveContainer width="100%" height={300}><BarChart data={[{name:'Month',income:report?.income||0,expense:report?.expenses||0}]}><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="income" fill="#10b981"/><Bar dataKey="expense" fill="#ef4444"/></BarChart></ResponsiveContainer></div><div className="card"><h3>Category expenses</h3><ResponsiveContainer width="100%" height={300}><PieChart><Pie data={report?.categoryExpenses||[]} dataKey="value" nameKey="name" outerRadius={110}>{(report?.categoryExpenses||[]).map((_:any,i:number)=><Cell key={i} fill={['#6366f1','#f97316','#22c55e','#ec4899','#eab308'][i%5]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div></div></>
}

function TransactionModal({tx,cats,close,saved,notify}:{tx:Tx|null;cats:Category[];close:()=>void;saved:()=>void;notify:(m:string,e?:boolean)=>void}){
  const [form,setForm]=useState<{description:string;amount:string;date:string;type:TxType;categoryId:string;currency:string}>({description:tx?.description||'',amount:tx?String(tx.amount):'',date:tx?tx.date.slice(0,10):new Date().toISOString().slice(0,10),type:tx?.type||'EXPENSE',categoryId:tx?.categoryId||'',currency:tx?.currency||'USD'})
  async function submit(e:any){e.preventDefault();try{await api(tx?`/api/transactions/${tx.id}`:'/api/transactions',{method:tx?'PUT':'POST',body:JSON.stringify({...form,amount:Number(form.amount),date:form.date})});saved()}catch(e:any){notify(e.message,true)}}
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className="modal"><div className="modal-title"><h2>{tx?'Edit transaction':'Add transaction'}</h2><button onClick={close}>×</button></div><form className="stack" onSubmit={submit}><label>Description<input required value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><div className="form-row"><label>Amount<input required type="number" min=".01" step=".01" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></label><label>Date<input required type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label></div><div className="form-row"><label>Type<select value={form.type} onChange={e=>setForm({...form,type:e.target.value as TxType})}><option>EXPENSE</option><option>INCOME</option></select></label><label>Currency<select value={form.currency} onChange={e=>setForm({...form,currency:e.target.value})}>{['USD','EUR','GBP','INR','JPY','CAD','AUD'].map(c=><option key={c}>{c}</option>)}</select></label></div><label>Category<select required value={form.categoryId} onChange={e=>setForm({...form,categoryId:e.target.value})}><option value="">Select category</option>{cats.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><button className="primary wide">{tx?'Save changes':'Add transaction'}</button></form></div></div>
}
