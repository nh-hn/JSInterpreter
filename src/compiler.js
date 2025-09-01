import {ArrayLiteral, BlockStatement, BooleanLiteral, CallExpression, ExpressionStatement, FunctionLiteral, HashLiteral, Identifier, IfExpression, IndexExpression, InfixExpression, IntegerLiteral, LetStatement, PrefixExpression, Program, ReturnStatement, StringLiteral} from "./ast.js";
import {CompiledFunction, MonkeyInteger, MonkeyString} from "./object.js";
import {Opcode, make, Instructions} from "./code.js";
import {SymbolScope, SymbolTable} from "./symbolTable.js";
import {builtins} from "./builtins.js";

class Bytecode{
    constructor(instructions,constants) {
        //初始化指令和常量属性
        this.instructions = instructions;
        this.constants = constants;
    }
}

class EmittedInstruction{
    constructor(opcode ,position ) {
        this.opcode = opcode;
        this.position = position;
    }
}


//添加一个作用域
class CompilationScope {
    constructor() {
        this.instructions = new Instructions();
        this.lastInstruction = new EmittedInstruction()
        this.previousInstruction = new EmittedInstruction();
    }
}

export class Compiler{
    constructor(constants,symbolTable){
        //初始化指令和常量数组
        // this.instructions = new Instructions();
        this.constants = constants || [];
        this.errors = [];
        // this.lastInstruction = new EmittedInstruction();
        // this.previousInstruction = new EmittedInstruction();
        this.symbolTable = symbolTable || new SymbolTable();
        //初始化主作用域
        const mainScope = new CompilationScope();
        this.scopes = [mainScope]
        this.scopeIndex = 0

        builtins.forEach((builtin,i) => {
            this.symbolTable.defineBuiltin(builtin.name,i);
        })

    }

    //根据当前作用域访问指令
    currentInstructions(){
        return this.scopes[this.scopeIndex].instructions
    }
    //进入新作用域
    enterScope(){
        const scope = new CompilationScope();
        this.scopes.push(scope)
        this.scopeIndex++
        this.symbolTable = new SymbolTable(this.symbolTable);
    }
    //离开新作用域
    leaveScope(){
        //离开后，得返回作用域的最后一条指令
        const instructions = this.currentInstructions();
        this.scopes = this.scopes.slice(0,this.scopes.length-1)
        this.scopeIndex--;
        //相当于退出当前作用域
        this.symbolTable = this.symbolTable.outer;

        return instructions
    }

    compile(node){
        //非常重要的一部分，遍历ast转化为指令,递归遍历
        if(node instanceof Program){
            for (let s of node.statements) {
                this.compile(s)
            }
        }else if(node instanceof ExpressionStatement){
            this.compile(node.expression);
            //编译完成后生成一个Oppop指令清理栈
            this.emit(Opcode.OpPop);
        }else if(node instanceof InfixExpression){
            if(node.operator === '<'){
                this.compile(node.right)
                this.compile(node.left)
                this.emit(Opcode.OpGreaterThan)
                return;
            }
            this.compile(node.left)
            this.compile(node.right)
            switch (node.operator){
                case '+':
                    this.emit(Opcode.OpAdd)
                    break;
                case '-':
                    this.emit(Opcode.OpSub)
                    break;
                case '*':
                    this.emit(Opcode.OpMul)
                    break;
                case '/':
                    this.emit(Opcode.OpDiv)
                    break;
                case '>':
                    this.emit(Opcode.OpGreaterThan)
                    break;
                case '==':
                    this.emit(Opcode.OpEqual)
                    break;
                case '!=':
                    this.emit(Opcode.OpNotEqual)
                    break;
                default:
                    console.log('进入了错误分支')
                    this.errors.push(new Error(`input errors ${node.operator} undefined`))
                    return;
            }
        }else if (node instanceof PrefixExpression){
            this.compile(node.right)
            switch (node.operator){
                case '-':
                    this.emit(Opcode.OpMinus);
                    break;
                case '!':
                    this.emit(Opcode.OpBang);
                    break;
                default:
                    return new Error(`unknown operator ${node.operator}`)
            }
            return null;
        }
        else if(node instanceof IntegerLiteral){
            //如果是整数节点，就实例化对象，得到这个值，并且要存放到常量池中，并返回在常量池的索引
            const integer = new MonkeyInteger(node.value)
            const constantIndex = this.addConstant(integer);
            //生成指令
            this.emit(Opcode.OpConstant,constantIndex);
        }else if(node instanceof BooleanLiteral){
            if(node.value){
                this.emit(Opcode.OpTrue)
            }else{
                this.emit(Opcode.OpFalse)
            }
            return null;
        }else if(node instanceof IfExpression){
            this.compile(node.condition);
            const jumpTruthyPos = this.emit(Opcode.OpJumpNotTruthy,9999)
            this.compile(node.consequence)
            if(this.lastInstructionIs(Opcode.OpPop)){
                this.removeLastPop();
            }
            const jumpPos = this.emit(Opcode.OpJump,9999)
            // const afterConsequencePos = this.instructions.length;
            const afterConsequencePos = this.currentInstructions().length
            this.changeOperand(jumpTruthyPos,afterConsequencePos);
            //最后要跳转的位置
            if(!node.alternative){
                this.emit(Opcode.OpNull)
            }else{
                this.compile(node.alternative);
                if(this.lastInstructionIs(Opcode.OpPop)){
                    this.removeLastPop();
                }
            }
            this.changeOperand(jumpPos, this.currentInstructions().length)
            return null;
        }else if(node instanceof BlockStatement){
            for (let x of node.statements) {
                this.compile(x)
            }
            return null;
        }else if(node instanceof LetStatement){
            const symbol = this.symbolTable.define(node.name.value)
            this.compile(node.value)

            if(symbol.scope === SymbolScope.GLOBAL){
                this.emit(Opcode.OpSetGlobal,symbol.index)
            }else{
                this.emit(Opcode.OpSetLocal,symbol.index)
            }

        }else if(node instanceof Identifier){
            const symbol1 = this.symbolTable.resolve(node.value)
            if(!symbol1){
                console.error(`undefined variable ${node.value}`)
            }
            this.loadSymbol(symbol1)
        }else if(node instanceof StringLiteral){
            const str = new MonkeyString(node.value);
            const constantIndex = this.addConstant(str);
            this.emit(Opcode.OpConstant,constantIndex);
        }else if(node instanceof ArrayLiteral){
            for (let x of node.elements) {
                this.compile(x)
            }
            this.emit(Opcode.OpArray,node.elements.length);

        }else if(node instanceof HashLiteral){
            const keys = [];
            node.pairs.forEach((v,k) => {
                keys.push(k);
            })
            keys.sort((i,j) => {
                return i.value < j.value ? -1:1
            })
            for (let k of keys) {
                this.compile(k)
                const value = node.pairs.get(k)
                this.compile(value)
            }
            this.emit(Opcode.OpHash,keys.length*2)
        }else if(node instanceof IndexExpression){
            this.compile(node.left)
            this.compile(node.index)
            this.emit(Opcode.OpIndex)
        }else if(node instanceof FunctionLiteral){
            this.enterScope();

            if (node.name !== ''){
                this.symbolTable.defineFunctionName(node.name)
            }

            for (let x of node.parameters) {
                this.symbolTable.define(x.value)
            }

            this.compile(node.body)//在函数作用域编译函数的body
            if(this.lastInstructionIs(Opcode.OpPop)){
                this.replaceLastPopWithReturn()
            }
            if(!this.lastInstructionIs(Opcode.OpReturnValue)){
                this.emit(Opcode.OpReturn)
            }
            const freeSymbols = this.symbolTable.freeSymbols;

            const numLocals = this.symbolTable.numDefinitions; // 函数编译后有多少局部变量

            const instruction = this.leaveScope()

            for (let x of freeSymbols) {
                this.loadSymbol(x) //free是最后入栈的
            }

            const compiledFn = new CompiledFunction(instruction,numLocals,node.parameters.length)

            const constantIndex = this.addConstant(compiledFn)
            this.emit(Opcode.OpClosure,constantIndex,freeSymbols.length);
        }else if(node instanceof ReturnStatement){
            this.compile(node.value)
            this.emit(Opcode.OpReturnValue)
        }else if(node instanceof CallExpression){
            this.compile(node.function)
            for (let x of node.fnArgs) {
                this.compile(x)
            }
            this.emit(Opcode.OpCall,node.fnArgs.length);
        }
        return null
    }
    //loadSymbol
    loadSymbol(s){
        switch (s.scope){
            case SymbolScope.GLOBAL:
                this.emit(Opcode.OpGetGlobal,s.index);
                break;
            case SymbolScope.LOCAL:
                this.emit(Opcode.OpGetLocal,s.index);
                break;
            case SymbolScope.BUILTIN:
                this.emit(Opcode.OpGetBuiltin,s.index);
                break;
            case SymbolScope.FREE:
                this.emit(Opcode.OpGetFree,s.index);
                break;
            case SymbolScope.FUNCTION:
                this.emit(Opcode.OpCurrentClosure);
                break;
            default:
                throw new Error('loadSymbol error')
        }
    }
    //将最后一条pop替换成return
    replaceLastPopWithReturn(){
        const lasPos = this.scopes[this.scopeIndex].lastInstruction.position;
        const newIns = make(Opcode.OpReturnValue);
        this.replaceInstruction(lasPos,newIns);
        this.scopes[this.scopeIndex].lastInstruction.opcode = Opcode.OpReturnValue
    }
    //将指令添加到指令列表，并返回新指令位置
    addInstruction(ins){
        // const posNewInstruction = this.instructions.length;
        // this.instructions.push(...ins);
        // return posNewInstruction
        const currentIns = this.currentInstructions();
        const posNewInstruction = currentIns.length
        const updateInstructions = new Instructions(...currentIns,...ins);
        this.scopes[this.scopeIndex].instructions = updateInstructions
        return posNewInstruction
    }
    //根据操作码和操作数生成指令，并添加到指令列表
    emit(op,...operands){
        const ins = make(op,...operands);
        const pos = this.addInstruction(ins);
        this.setLastInstruction(op,pos);
        return pos;
    }
    //设置最后一条指令
    setLastInstruction(op,pos){
        this.scopes[this.scopeIndex].previousInstruction = this.scopes[this.scopeIndex].lastInstruction
        this.scopes[this.scopeIndex].lastInstruction = new EmittedInstruction(op,pos);
        // debugger

    }
    //判断最后一条是否为pop语句
    lastInstructionIs(op) {
        if(this.currentInstructions().length === 0){
            return false;
        }
        return this.scopes[this.scopeIndex].lastInstruction.opcode === op
    }

    //移除最后一条pop语句
    removeLastPop() {
        // this.instructions = this.instructions.slice(
        //     0,
        //     this.lastInstruction.position
        // )
        // this.lastInstruction = this.previousInstruction
        const last = this.scopes[this.scopeIndex].lastInstruction
        const previous = this.scopes[this.scopeIndex].previousInstruction
        const old = this.currentInstructions();
        const newIns = old.slice(0,last.position)
        this.scopes[this.scopeIndex].instructions = newIns
        this.scopes[this.scopeIndex].lastInstruction = previous
    }
    //跟重定位差不多，先占位，然后替换
    replaceInstruction(pos,newInstruction){
        const ins = this.currentInstructions();
        for (let i = 0; i < newInstruction.length; i++) {
            ins[pos + i] = newInstruction[i]
        }
    }
    //改变
    changeOperand(opPos,operand){
        const op = this.currentInstructions()[opPos]
        const newInstruction = make(op,operand);
        this.replaceInstruction(opPos,newInstruction)
    }
    addConstant(obj){
        this.constants.push(obj)
        return this.constants.length-1
    }
    bytecode(){
        //生产字节码
        return new Bytecode(this.currentInstructions(),this.constants);
    }
}