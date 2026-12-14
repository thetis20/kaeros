import 'react';

function Backdrop({src, width = '100vw', height = '100vh', children}) {
    return (
        <div style={{
            position: 'relative',
            display: 'flex',
            height,
            width,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            backgroundColor: 'black'
        }}>
            <img src={src} alt="" className='width-full'/>
            <div style={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}>
                {children}
            </div>
        </div>
    );
}

export default Backdrop;
