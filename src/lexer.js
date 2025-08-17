// lexer/lexer.js

import {Token,TokenType,lookupIdent} from "./token.js";

class Lexer {
    constructor(input) {
        this.input = input;
        this.position = 0;      // 当前字符位置（指向当前字符）
        this.readPosition = 0;  // 下一个要读取的字符位置
        this.ch = '';           // 当前查看的字符，初始化为空
        this.readChar();        // 先读取第一个字符，初始化ch
    }

    readChar() {
        if (this.readPosition >= this.input.length) {
            this.ch = null;  // 到字符串末尾，用 null 表示 EOF
        } else {
            this.ch = this.input[this.readPosition];
        }
        this.position = this.readPosition;
        this.readPosition += 1;
    }
    //预读一个字节
    peekChar(){
        if(this.readPosition >= this.input.length) {
            return;
        }else{
            return this.input[this.readPosition]
        }
    }

    NextToken(){
        let tok = this.newToken(null,null);
        //跳过空白字符
        this.skipWhitespace();
        switch (this.ch) {
            case '=':
                if(this.peekChar() === '='){
                    const ch = this.ch;
                    this.readChar();
                    tok = this.newToken(TokenType.EQ,ch + this.ch);
                }else{
                    tok = this.newToken(TokenType.ASSIGN, this.ch);
                }

                break;
            case ';':
                tok = this.newToken(TokenType.SEMICOLON, this.ch);
                break;
            case '(':
                tok = this.newToken(TokenType.LPAREN, this.ch);
                break;
            case ')':
                tok = this.newToken(TokenType.RPAREN, this.ch);
                break;
            case ',':
                tok = this.newToken(TokenType.COMMA, this.ch);
                break;
            case '+':
                tok = this.newToken(TokenType.PLUS, this.ch);
                break;
            case '*':
                tok = this.newToken(TokenType.ASTERISK, this.ch);
                break
            case '-':
                tok = this.newToken(TokenType.MINUS, this.ch);
                break
            case '/':
                tok = this.newToken(TokenType.SLASH, this.ch);
                break
            case '!':
                if(this.peekChar() === '='){
                    const ch = this.ch;
                    this.readChar();
                    const literal = ch + this.ch;
                    tok = this.newToken(TokenType.NOT_EQ,literal)
                }else{
                    tok = this.newToken(TokenType.BANG, this.ch);
                }
                break
            case '>':
                tok = this.newToken(TokenType.GT, this.ch);
                break
            case '<':
                tok = this.newToken(TokenType.LT, this.ch);
                break;
            case '{':
                tok = this.newToken(TokenType.LBRACE, this.ch);
                break;
            case '}':
                tok = this.newToken(TokenType.RBRACE, this.ch);
                break;
            case '"':
                tok = this.newToken(TokenType.STRING,this.readString())
                break;
            case "[":
                tok = this.newToken(TokenType.LBRACKET,this.ch);
                break;
            case "]":
                tok = this.newToken(TokenType.RBRACKET,this.ch);
                break;
            case ":":
                tok = this.newToken(TokenType.COLON,this.ch);
                break;
            case null:
                tok = this.newToken(TokenType.EOF, "");
                break;
            default:
                if(this.isLetter(this.ch)){
                    //还得判断这个字符是关键字还是标识符
                    tok.literal = this.readIdentifier();
                    tok.type = lookupIdent(tok.literal);
                    return tok;
                }else if(this.isNumber(this.ch)){
                    tok.type = TokenType.INT;
                    tok.literal = this.readNumber();
                    return tok
                }else{
                    // 这里你后续可能扩展，比如识别IDENT、INT等
                    tok = this.newToken(TokenType.ILLEGAL, this.ch || "");
                }

        }



        this.readChar();
        return tok;
    }

    //读字母
    readIdentifier(){
        //先确定开始位置
        let start = this.position
        //一直读判断是否为字母
        while(this.isLetter(this.ch)){
            this.readChar();
        }
        //截取
        return this.input.substring(start,this.position);

    }
    //读数字
    readNumber(){
        let start = this.position
        while(this.isNumber(this.ch)){
            this.readChar();
        }
        return this.input.substring(start,this.position);
    }
    //读字符串
    readString(){
        let start = this.position + 1;
        while(true){
            this.readChar();
            if(this.ch === '"'){
                break
            }
        }
        return this.input.substring(start,this.position)
    }
    //判断是否为字符
    isLetter(ch){
        if(ch === undefined || ch === null){
            return false;
        }
        //判断是否为字母或下划线开头，作为字符
        return /[a-z]/i.test(ch) || ch === '_';
    }
    //判断是否为数字
    isNumber(ch){
        return !isNaN(parseInt(ch)) && ch !== ''
    }
    //跳过空白字符
    skipWhitespace(){
        while(this.ch === '\n' || this.ch === '\t' ||
            this.ch === '\r' || this.ch === ' '){

            this.readChar();
        }
    }

    newToken(type,literal){
        return new Token(type,literal);
    }
}




export {Lexer}
