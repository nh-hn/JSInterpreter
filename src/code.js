//指令
class Instructions extends Array{
    constructor(...args){
        if(args.length === 1){
            super()
            this.push(args[0])
        }else{
            super(...args);
        }

    }
    toString() {
        let out = '';
        let i = 0;
        while(i < this.length){
            const def = lookup(this[i])
            if(!def){
                out += `ERROR: opcode ${this[i]} undefined\n`
                i++
                continue
            }
            const {operands,offset} = readOperands(def,this.slice(i+1))
            out += `${String(i).padStart(4,'0')} ${this.fmtInstruction(def,operands)}\n`
            i += 1 + offset
        }
        return out
    }

    //
    fmtInstruction(def,operands){
        const operandCount = def.operandWidths.length
        if(operands.length !== operandCount){
            return `ERROR: operand len${operands.length} does not match defined ${operandCount}\n`
        }
        switch (operandCount){
            case 0:
                return def.name
            case 1:
                return `${def.name} ${operands[0]}`
            case 2:
                return `${def.name} ${operands[0]} ${operands[1]}`
            default:
                return `ERROR: unhandled operandCount for ${def.name}\n`
        }
    }
}
//操作码
const Opcode = {
    OpConstant:0,
    OpAdd:1,// +
    OpPop:2,// 弹栈
    OpSub:3,// -
    OpMul:4,// *
    OpDiv:5,// /
    OpTrue:6,
    OpFalse:7,
    OpEqual:8, // ==
    OpNotEqual:9, // !=
    OpGreaterThan:10, //>
    //为什么没有小于呢，因为 <号可以重排为 >号，5 > 3 ---> 3 < 5，保持更小的指令集，循环更为紧凑
    OpMinus:11, // -
    OpBang:12,// !
    OpJumpNotTruthy:13,
    OpJump:14,
    OpNull:15,
    OpGetGlobal:16,
    OpSetGlobal:17,
    OpArray:18,
    OpHash:19,
    OpIndex:20,
    //调用函数
    OpCall:21,
    //有返回值
    OpReturnValue:22,
    //无返回值默认返回null
    OpReturn:23,
    OpGetLocal:24,
    OpSetLocal:25,
    //内置函数
    OpGetBuiltin:26,
    OpClosure:27,
    OpGetFree:28,
    OpCurrentClosure:29,

}
//工具类
class Definition{
    constructor(name,operandWidths) {
        this.name = name; //操作码名称
        this.operandWidths = operandWidths || []; //操作数长度
    }
}
//定义指令
const definitions = {
    [Opcode.OpConstant]:new Definition('OpConstant',[2]),
    [Opcode.OpAdd]:new Definition('OpAdd',[]),
    [Opcode.OpPop]:new Definition('OpPop',[]),
    [Opcode.OpSub]:new Definition('OpSub',[]),
    [Opcode.OpMul]:new Definition('OpMul',[]),
    [Opcode.OpDiv]:new Definition('OpDiv',[]),
    [Opcode.OpTrue]:new Definition('OpTrue',[]),
    [Opcode.OpFalse]:new Definition('OpFalse',[]),
    [Opcode.OpEqual]:new Definition('OpEqual',[]),
    [Opcode.OpNotEqual]:new Definition('OpNotEqual',[]),
    [Opcode.OpGreaterThan]:new Definition('OpGreaterThan',[]),
    [Opcode.OpMinus]:new Definition('OpMinus',[]),
    [Opcode.OpBang]:new Definition('OpBang',[]),
    [Opcode.OpJumpNotTruthy]:new Definition('OpJumpNotTruthy',[2]),
    [Opcode.OpJump]:new Definition('OpJump',[2]),
    [Opcode.OpNull]:new Definition('OpNull',[]),
    [Opcode.OpGetGlobal]:new Definition('OpGetGlobal',[2]),
    [Opcode.OpSetGlobal]:new Definition('OpSetGlobal',[2]),
    [Opcode.OpArray]:new Definition('OpArray',[2]),
    [Opcode.OpHash]:new Definition('OpHash',[2]),
    [Opcode.OpIndex]:new Definition('OpIndex',[]),
    [Opcode.OpCall]:new Definition('OpCall',[1]),
    [Opcode.OpReturnValue]:new Definition('OpReturnValue',[]),
    [Opcode.OpReturn]:new Definition('OpReturn',[]),
    [Opcode.OpGetLocal]:new Definition('OpGetLocal',[1]),
    [Opcode.OpSetLocal]:new Definition('OpSetLocal',[1]),
    [Opcode.OpGetBuiltin]:new Definition('OpGetBuiltin',[1]),
    [Opcode.OpClosure]:new Definition('OpClosure',[2,1]), // 2个操作数，第一个操作数常量索引，第二个操作数自由变量数量。
    [Opcode.OpGetFree]:new Definition('OpGetFree',[1]),
    [Opcode.OpCurrentClosure]:new Definition('OpCurrentClosure',[]),

}
//检查操作码是否被定义
function lookup(op){
    const def = definitions[op]
    //如果没有定义就报错
    if(!def){
        throw new Error(`opcode ${op} undefined`)
    }
    return def
}
//编译指令
function make(op,...operands){
    //查找操作码是否被定义
    const def = lookup(op);
    let instructionLen = 1;
    for (let w of def.operandWidths){
        instructionLen += w;
    }
    //定义指令
    let instruction = new Instructions(instructionLen).fill(0);
    instruction[0] = op;

    let offset = 1;
    for (let i = 0; i < operands.length; i++) {
        let o = operands[i];
        let width = def.operandWidths[i];
        switch (width){
            case 1:
                instruction[offset] = o;
                break;
            case 2:
                //对于2字节操作数，使用DataView进行大端排序
                let view = new DataView(new ArrayBuffer(2));
                view.setUint16(0,o,false);
                for (let j=0; j < 2;j++){
                    instruction[offset + j] = view.getUint8(j)
                }
                break;
        }
        offset += width;
    }
    return instruction
}
//读取操作数的函数
function readOperands(def,ins){
    //根据操作数大小构造一个数组并填充0占位，比如两个操作数就是[0,0]
    const operands = new Array(def.operandWidths.length).fill(0);

    let offset = 0;

    for (let i = 0; i < def.operandWidths.length; i++) {
        const width = def.operandWidths[i]
        switch (width){
            case 1:
                operands[i] = readUint8(ins.slice(offset))
                break;
            case 2:
                operands[i] = readUint16(ins.slice(offset));
                break;
        }
        offset += width;
    }

    return {operands,offset}
}
//读取16位无符号整数
function readUint16(ins){
    const buffer = new ArrayBuffer(2);
    const view = new DataView(buffer)
    for (let i = 0; i < 2; i++) {
        view.setUint8(i,ins[i])
    }
    return view.getUint16(0,false)
}
//读取1字节
function readUint8(ins){
    return ins[0]
}
export {Opcode,Instructions,make,lookup,readOperands,readUint16,readUint8}