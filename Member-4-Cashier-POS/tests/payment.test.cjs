const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const source = fs.readFileSync('public/app.js','utf8');
const html = fs.readFileSync('public/index.html','utf8');
const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length);
const element = () => ({
    value:'', checked:false, hidden:false, disabled:false,
    textContent:'', innerHTML:'', style:{},
    classList:{toggle(){},add(){},remove(){}},
    removeAttribute(){},replaceChildren(){},appendChild(){},addEventListener(){}
});
function setup(mode='success') {
    const elements = Object.fromEntries(ids.map(id=>[id,element()]));
    const storage = new Map();
    const posts = [];
    let status='PENDING', method='Cash', reference='';
    const getOrder=()=>({
        order_no:'TEST-ORDER-1',total:85,payment_status:status,
        fulfillment_status:'RECEIVED',erp_status:status==='PAID'?'Submitted':'Draft',items:[]
    });
    const ctx=vm.createContext({
        document:{
            getElementById:id=>{assert.ok(elements[id],id);return elements[id];},
            addEventListener(){},createElement:element
        },
        window:{addEventListener(){}, print(){}},
        localStorage:{
            getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
        },
        alert(){},confirm:()=>true,crypto:crypto.webcrypto,
        fetch:async(url,options)=>{
            let code=200,data;
            if(url.endsWith('/payment')){
                const payload=JSON.parse(options.body);posts.push(payload);
                if(mode==='reject'){code=409;data={error:'Transaction reference already used'};}
                else if(mode==='uncertain'){throw Error('Connection lost');}
                else {
                    status='PAID';method=payload.payment_method;reference=payload.reference_number;
                    data={payment_status:'PAID'};
                }
            } else if(url.startsWith('/receipts/')){
                data={order_no:'TEST-ORDER-1',total:85,payment_status:'PAID',
                    payment_method:mode==='mismatch'?'Cash':method,reference_number:reference,
                    receipt_no:'TEST-INVOICE',payment_entry:'TEST-PAYMENT',items:[]};
            } else if(url==='/orders'){data={orders:[getOrder()]};}
            else if(url==='/orders/TEST-ORDER-1'){data=getOrder();}
            else{throw Error(url);}
            return {ok:code===200,status:code,text:async()=>JSON.stringify(data)};
        }
    });
    vm.runInContext(source,ctx);
    const run=code=>vm.runInContext(code,ctx);
    run("token='mock-session'; order={id:'TEST-ORDER-1',total:85,payment_status:'PENDING',fulfillment_status:'RECEIVED',erp_status:'Draft',items:[]}");
    return {run,elements,storage,posts};
}
(async()=>{
    for(const provider of ['GCash','MariBank']){
        const {run,elements,storage,posts}=setup();
        run("selectPaymentMethod('online'); selectProvider("+JSON.stringify(provider)+");");
        elements.paymentQR.onload();
        assert.equal(elements.payButton.disabled,true);
        elements.onlineReference.value=' test-ref-001 ';run('resetVerification()');
        assert.equal(elements.paymentVerified.disabled,false);
        assert.equal(elements.payButton.disabled,true);
        elements.paymentVerified.checked=true;run('calculateChange()');
        assert.equal(elements.payButton.disabled,false);
        await run('pay()');
        assert.deepEqual(posts,[{amount:85,payment_method:provider,reference_number:'TEST-REF-001',manually_verified:true}]);
        assert.equal(storage.size,0);assert.equal(run('order.payment_status'),'PAID');
        assert.match(elements.receipt.innerHTML,new RegExp(provider));assert.equal(elements.payButton.disabled,true);
        console.log('PASS '+provider+' payload, confirmation gate and receipt');
    }
    {
        const {run,elements,posts,storage}=setup();
        elements.cash.value='100';run('calculateChange()');assert.equal(elements.payButton.disabled,false);
        await run('pay()');
        assert.deepEqual(posts,[{amount:85,payment_method:'Cash',reference_number:'',manually_verified:false}]);
        assert.equal(storage.size,0);assert.match(elements.paymentMessage.textContent,/15\.00/);
        console.log('PASS cash amount and change');
    }
    for(const mode of ['reject','uncertain','mismatch']){
        const {run,elements,posts,storage}=setup(mode);
        run("selectPaymentMethod('online'); selectProvider('GCash');");
        elements.paymentQR.onload();elements.onlineReference.value='TEST-REF-002';
        elements.paymentVerified.checked=true;run('calculateChange()');
        await run('pay()');
        assert.equal(posts.length,1);
        assert.equal(storage.size,mode==='reject'?0:1);
        assert.equal(run('paymentUnverified'),mode!=='reject');
        if(mode!=='reject'){
            await run('pay()');assert.equal(posts.length,1);
            elements.orderId.value='TEST-ORDER-1';await run('getOrder()');
            assert.equal(storage.size,1);
        }
        console.log('PASS '+mode+' payment handling');
    }
})().catch(error=>{console.error(error);process.exit(1);});
