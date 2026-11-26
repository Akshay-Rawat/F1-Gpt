
import "./global.css"


export const metadata = {
    title: "F1GPT",
    descrption:"The place to go for all your formula 1 quesstion"
}

const RootLayout = ({children})=>{
    return(
        <html>
            <body>{children}</body>
            </html>
    )
}

export default RootLayout;