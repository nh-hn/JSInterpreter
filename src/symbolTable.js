//作用域对象
export const SymbolScope = {
    GLOBAL: 'GLOBAL',
    LOCAL:'LOCAL',
    BUILTIN:'BUILTIN',
    FREE:'FREE',
    FUNCTION:'FUNCTION'
}

export class MonkeySymbol{
    constructor(name,scope,index){
        this.name = name;
        this.scope = scope;//作用域
        this.index = index;//在符号表中的索引

    }
}
//符号表
export class SymbolTable{
    constructor(outer) {
        this.outer = outer;
        this.store = {}
        this.numDefinitions = 0
        this.freeSymbols = [];
    }
    //定义
    define(name){
        const symbol = new MonkeySymbol(
            name,
            this.outer === undefined ? SymbolScope.GLOBAL : SymbolScope.LOCAL,
            this.numDefinitions
        )
        this.store[name] = symbol
        this.numDefinitions++
        return symbol
    }
    //
    defineBuiltin(name,index){
        const symbol = new MonkeySymbol(
            name,
            SymbolScope.BUILTIN,
            index
        )
        this.store[name] = symbol;
        return symbol
    }
    //
    defineFree(o){
        this.freeSymbols.push(o);
        const symbol = new MonkeySymbol(
            o.name,
            SymbolScope.FREE,
            this.freeSymbols.length - 1
        )
        this.store[o.name] = symbol
        return symbol
    }
    //
    defineFunctionName(name){
        const symbol = new MonkeySymbol(name,SymbolScope.FUNCTION,0);
        this.store[name] = symbol
        return symbol;

    }
    //
    resolve(name){
        let symbol = this.store[name];
        if(!symbol && this.outer !== undefined){
            symbol = this.outer.resolve(name);
            if(!symbol){
                return ;
            }
            if(symbol.scope === SymbolScope.GLOBAL || symbol.scope === SymbolScope.BUILTIN){
                return symbol
            }
            return this.defineFree(symbol);
        }
        return symbol
    }
}