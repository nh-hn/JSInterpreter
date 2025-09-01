import {Opcode, readUint16, readUint8} from "./code.js";
import {Closure, CompiledFunction, MonkeyArray, MonkeyBoolean, MonkeyBuiltin, MonkeyHash, MonkeyInteger, MonkeyNull, MonkeyObjectType, MonkeyString} from "./object.js";
import {Frame} from './frame.js'
import {builtins} from "./builtins.js";


const Stacksize = 1024;//2048
const GloblSize = 65536;// 2字节
const MaxFrames = 1024;
//优化节省性能
const singleTrue = new MonkeyBoolean(true);
const singleFalse = new MonkeyBoolean(false);
const singleNull = new MonkeyNull();

function nativeBoolToBooleanObject(bool) {
    return bool ? singleTrue : singleFalse
}
function isTruthy(obj){
    if(obj instanceof MonkeyBoolean){
       return obj.value
    }else if(obj instanceof MonkeyNull){
        return false
    }
    return true
}

class VM{
    constructor(bytecode,globals) {
        //主帧初始化
        const mainFn = new CompiledFunction(bytecode.instructions);
        const mainClosure = new Closure(mainFn);
        const mainFrame = new Frame(mainClosure,0)

        const frames = new Array(MaxFrames);
        frames[0] = mainFrame
        //传入的bytecode存放字节码和常量池
        this.constants = bytecode.constants;
        //构造栈
        this.stack = new Array(Stacksize).fill(null);
        this.globals = globals || new Array(GloblSize).fill(null);
        //栈指针
        this.sp = 0

        this.frames = frames
        this.framesIndex = 1;
    }
    //增加一个帧
    pushFrame(f){
        this.frames[this.framesIndex] = f;
        this.framesIndex++;
    }
    //当前的栈帧
    currentFrame(){
        return this.frames[this.framesIndex-1];
    }
    //销毁一个栈帧
    popFrame(){
        this.framesIndex--;
        return this.frames[this.framesIndex]
    }

    //返回栈顶元素
    stackTop(){
        if(this.sp == 0){
            return null
        }
        return this.stack[this.sp-1]
    }
    //上一次被弹出栈的元素
    lastPoppedStackElem(){
        return this.stack[this.sp]
    }
    //将得到的常量入栈
    push(o){
        if(this.sp >= Stacksize){
            return new Error(`stack overflow`)
        }
        this.stack[this.sp] = o;
        this.sp++;
    }
    //栈顶出栈
    pop(){
        if(this.sp == 0){
            return null
        }
        const o = this.stack[this.sp-1];
        this.sp--
        return o
    }
    //
    pushClosure(constIndex,numFree){
        const constant = this.constants[constIndex];
        if(!(constant instanceof CompiledFunction)){
            throw new Error(`pushClosure error`)
        }
        const free = []
        for (let i = 0; i < numFree; i++) {
            free[i] = this.stack[this.sp - numFree + i];
        }
        this.sp = this.sp - numFree;
        const closure = new Closure(constant,free)
        return this.push(closure)
    }
    //执行方法
    run(){
        let ip = 0;
        let ins,op;
        while(this.currentFrame().ip < this.currentFrame().instructions().length-1){
            this.currentFrame().ip++;
            ip = this.currentFrame().ip;
            ins = this.currentFrame().instructions();
            //取出操作数
            const op = ins[ip];
            //根据操作数类型选择对应的判断
            switch (op){
                case Opcode.OpConstant:
                    const constIndex = readUint16(ins.slice(ip+1))
                    //将ip指向下一个指令的操作码
                    this.currentFrame().ip += 2;
                    this.push(this.constants[constIndex])
                    break;
                case Opcode.OpSub:
                case Opcode.OpDiv:
                case Opcode.OpMul:
                case Opcode.OpAdd:
                    const err = this.excuteBinaryOperation(op);
                    if(err){
                        return err;
                    }
                    break;
                case Opcode.OpTrue:
                    this.push(singleTrue);
                    break;
                case Opcode.OpFalse:
                    this.push(singleFalse);
                    break;
                case Opcode.OpEqual:
                case Opcode.OpNotEqual:
                case Opcode.OpGreaterThan:
                    const err1 = this.executeComparison(op);
                    if(err1){
                        return err1;
                    }
                    break;
                case Opcode.OpBang:
                    let err2 = this.executeBangOperator()
                    if(err2){
                        return err2
                    }
                    break;
                case Opcode.OpMinus:
                    let err3 = this.excuteMinusOperator();
                    if(err3){
                        return err3
                    }
                    break;
                case Opcode.OpPop:
                    this.pop();
                    break;
                case Opcode.OpJump:
                    const pos = readUint16(ins.slice(ip+1))
                    this.currentFrame().ip = pos - 1;
                    break;
                case Opcode.OpJumpNotTruthy:
                    const pos_ = readUint16(ins.slice(ip+1))
                    this.currentFrame().ip += 2;
                    const condition = this.pop();
                    if(!isTruthy(condition)){
                        this.currentFrame().ip = pos_ - 1;
                    }
                    break;
                case Opcode.OpNull:
                    this.push(singleNull);
                    break;
                case Opcode.OpSetGlobal:
                    const globalIndex = readUint16(ins.slice((ip+1)))
                    this.currentFrame().ip += 2;
                    this.globals[globalIndex] = this.pop();
                    break;
                case Opcode.OpGetGlobal:
                    const globalIndex1 = readUint16(ins.slice(ip+1))
                    this.currentFrame().ip += 2;
                    this.push(this.globals[globalIndex1])
                    break;
                case Opcode.OpArray:
                    //获取数组长度
                    const numElements = readUint16(ins.slice(ip+1))
                    this.currentFrame().ip += 2;
                    const array = this.buildArray(this.sp - numElements,this.sp)
                    this.sp =this.sp - numElements;
                    const err4 = this.push(array)
                    if(err4){
                        return err4;
                    }
                    break;
                case Opcode.OpHash:
                    const hashnum = readUint16(ins.slice(ip+1))
                    this.currentFrame().ip += 2;
                    const hash = this.buildHash(this.sp-hashnum,this.sp)
                    this.sp = this.sp - hashnum;
                    this.push(hash);
                    break;
                case Opcode.OpIndex:
                    const index = this.pop();
                    const left = this.pop();
                    this.excuteIndexExpression(left,index);
                    break;
                case Opcode.OpCall:
                    const numArgs = readUint8(ins.slice(ip + 1)) //获取函数参数个数
                    this.currentFrame().ip += 1;
                    this.executeCall(numArgs)
                    break;
                case Opcode.OpReturnValue:
                    const returnValue = this.pop();
                    const fram = this.popFrame();
                    this.sp = fram.basePointer - 1
                    this.push(returnValue);
                    break;
                case Opcode.OpReturn:
                    const fram1 = this.popFrame();
                    this.sp = fram1.basePointer - 1;
                    this.push(singleNull);
                    break;
                case Opcode.OpSetLocal:
                    const localIndex = readUint8(ins.slice(ip+1))
                    this.currentFrame().ip += 1;
                    const frame1 = this.currentFrame();
                    this.stack[frame1.basePointer + localIndex] = this.pop();
                    break;
                case Opcode.OpGetLocal:
                    const localIndex1 = readUint8(ins.slice(ip+1)); // 读取索引
                    this.currentFrame().ip += 1;
                    const frame2 = this.currentFrame();
                    const value = this.stack[frame2.basePointer + localIndex1]
                    this.push(value)
                    break;
                case Opcode.OpGetBuiltin:
                    const builtinIndex = readUint8(ins.slice(ip+1));
                    this.currentFrame().ip += 1;
                    const definition = builtins[builtinIndex]
                    const err5 = this.push(definition.builtin);
                    if(err5){
                        return err5
                    }
                    break;
                case Opcode.OpClosure:
                    const constIndex_ = readUint16(ins.slice(ip+1));
                    const numFree = readUint8(ins.slice(ip + 3));
                    this.currentFrame().ip += 3;
                    this.pushClosure(constIndex_,numFree)
                    break;
                case Opcode.OpGetFree:
                    const freeIndex = readUint8(ins.slice(ip+1))
                    this.currentFrame().ip += 1
                    this.push(this.currentFrame().cl.free[freeIndex])
                    break;
                case Opcode.OpCurrentClosure:
                    const currentClosure = this.currentFrame().cl;
                    this.push(currentClosure)
                    break;
                default:
                    return new Error(`未知操作码: ${op}`)
            }
        }
    }
    //
    callClosure(cl,numargs){
        if(numargs != cl.fn.numParameters){
            throw new Error('callClosure error')
        }
        const frame = new Frame(cl,this.sp-numargs);
        this.pushFrame(frame)
        this.sp = frame.basePointer + cl.fn.numLocals;//开辟栈空间用于存放局部变量
        return null;
    }
    //
    executeCall(numargs){
        const callee = this.stack[this.sp - 1 - numargs]; //获取函数对象
        if(callee instanceof Closure){
            return this.callClosure(callee,numargs);
        }else if (callee instanceof MonkeyBuiltin){
            return this.callBuiltin(callee,numargs);
        }else{
            throw new Error('executeCall error')
        }
    }
    //
    callBuiltin(builtin,numargs){
        const args = this.stack.slice(this.sp-numargs,this.sp);
        const result = builtin.fn(...args);
        this.sp = this.sp - numargs - 1;
        if(result){
            this.push(result)
        }else{
            this.push(singleNull)
        }

    }
    //构建hash
    buildHash(startIndex,endIndex){
        const hashedPairs = {}
        for (let i = startIndex; i < endIndex; i+=2) {
            const key = this.stack[i]
            const value = this.stack[i+1]
            hashedPairs[key.hashKey()] = value
        }
        return new MonkeyHash(hashedPairs);
    }
    //构建数组，从栈里面取元素构造
    buildArray(startIndex,endIndex){
        return new MonkeyArray(this.stack.slice(startIndex,endIndex))
    }
    //索引表达式
    excuteIndexExpression(left,index){
        if(left.type() === MonkeyObjectType.ARRAY && index.type() === MonkeyObjectType.INTEGER){
            return this.executeArrayIndex(left,index);
        }else if(left.type() === MonkeyObjectType.HASH){
            return this.excuteHashIndex(left,index);
        }else{
            throw Error(`excuteIndexExpression error`)
        }

    }
    executeArrayIndex(arry,index){
        if(!(arry instanceof MonkeyArray) || !(index instanceof MonkeyInteger)){
            throw new Error(`Invalid typpes for array index op`)
        }
        const i = index.value;
        const max = arry.elements.length - 1;
        if(i<0 || i>max){
            return this.push(singleNull)
        }
        return this.push(arry.elements[i])
    }
    excuteHashIndex(hash,index){
        if(!(hash instanceof MonkeyHash)){
            throw new Error(`excuteHashIndex Invalid Hash`)
        }
        if(!index.hashKey){
            throw new Error(`excuteHashIndex Invalid Hash`)
        }
        const hashkey = index.hashKey()
        const pair = hash.pairs[hashkey]
        if(!pair){
            return this.push(singleNull)
        }
        return this.push(pair)
    }
    //二元表达式
    excuteBinaryOperation(op){
        const right = this.pop();
        const left = this.pop();
        if(right.type() === MonkeyObjectType.INTEGER &&
            left.type() === MonkeyObjectType.INTEGER
        ){
            return this.excuteBinaryIntegerOperation(op,left,right)
        }else if(right.type() === MonkeyObjectType.STRING &&
            left.type() === MonkeyObjectType.STRING
        ){
            return this.excuteBinaryStringOperation(op,left,right)
        }
        return new Error(`unsupported types: ${right.type()} ${left.type()}`)
    }
    excuteBinaryStringOperation(op,left,rig){
        if(op !== Opcode.OpAdd){
            return new Error(`unknown operator: ${op}`);
        }
        const lv = left.value;
        const rv = rig.value;
        return this.push(new MonkeyString(lv + rv));

    }
    excuteBinaryIntegerOperation(op,rig,left){
        const rv = rig.value;
        const lv = left.value;
        let res;
        switch (op){
            case Opcode.OpAdd:
                res = rv + lv
                break;
            case Opcode.OpSub:
                res = rv - lv;
                break;
            case Opcode.OpMul:
                res = rv * lv;
                break;
            case Opcode.OpDiv:
                res = Math.floor(rv / lv);
                break;
        }
        return this.push(new MonkeyInteger(res))
    }
    //判断比较
    executeIntegerComparison(op, left, right) {
        const leftValue = left.value
        const rightValue = right.value

        switch (op) {
            case Opcode.OpEqual:
                return this.push(nativeBoolToBooleanObject(rightValue === leftValue))
            case Opcode.OpNotEqual:
                return this.push(nativeBoolToBooleanObject(rightValue !== leftValue))
            case Opcode.OpGreaterThan:
                return this.push(nativeBoolToBooleanObject(leftValue > rightValue))
            default:
                return new Error(`unknown operator: ${op}`)
        }
    }
    executeComparison(op) {
        const right = this.pop()
        const left = this.pop()

        if (
            left.type() === MonkeyObjectType.INTEGER &&
            right.type() === MonkeyObjectType.INTEGER
        ) {
            return this.executeIntegerComparison(op, left, right)
        }

        switch (op) {
            case Opcode.OpEqual:
                return this.push(nativeBoolToBooleanObject(right === left))
            case Opcode.OpNotEqual:
                return this.push(nativeBoolToBooleanObject(right !== left))
            default:
                return new Error(
                    `unknown operator: ${op} (${left.type()} ${right.type()})`
                )
        }
    }
    //取反操作,负号前缀
    executeBangOperator(){
        const operand = this.pop();
        if(operand === singleTrue){
            return this.push(singleFalse)
        }else if(operand === singleFalse){
            return this.push(singleTrue)
        }else if(operand === singleNull){
            return this.push(singleTrue)
        }
        return this.push(singleFalse)
    }
    excuteMinusOperator(){
        const operand = this.pop();
        if(operand.type() !== MonkeyObjectType.INTEGER){
            return new Error(`unsupported type for negation: ${operand.type()}`)
        }
        const value = operand.value;
        return this.push(new MonkeyInteger(-value))
    }
}

export {VM}