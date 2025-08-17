const TokenType = {
    ILLEGAL: "ILLEGAL",
    EOF: "EOF",

    // 标识符 + 字面量
    IDENT: "IDENT", // add, foobar, x, y, ...
    INT: "INT",     // 1343456

    // 运算符
    ASSIGN: "=",
    PLUS: "+",
    MINUS:"-",
    BANG:"!",
    ASTERISK:"*",
    SLASH:"/",

    LT:"<",
    GT:">",

    EQ:"==",
    NOT_EQ:"!=",

    // 分隔符
    COMMA: ",",
    SEMICOLON: ";",

    LPAREN: "(",
    RPAREN: ")",
    LBRACE: "{",
    RBRACE: "}",

    // 关键字
    FUNCTION: "FUNCTION",
    LET: "LET",
    RETURN:"RETURN",
    IF:"IF",
    ELSE:"ELSE",
    TRUE:"TRUE",
    FALSE:"FALSE",

    STRING:"STRING",

    LBRACKET:'[',
    RBRACKET:']',

    COLON:':'
};

const keywordIdentMap = {
    fn:TokenType.FUNCTION,
    let:TokenType.LET,
    return:TokenType.RETURN,
    if:TokenType.IF,
    else:TokenType.ELSE,
    true:TokenType.TRUE,
    false:TokenType.FALSE,
}

export const lookupIdent = function (ident){
    if(keywordIdentMap[ident]){
        return keywordIdentMap[ident];
    }
    return TokenType.IDENT
}


class Token {
    constructor(type,literal) {
        this.type = type;
        this.literal = literal;
    }
}

export {Token,TokenType}