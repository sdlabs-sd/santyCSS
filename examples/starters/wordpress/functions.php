<?php
/**
 * Loads SantyCSS: the built santycss.css when it exists, the CDN file until then.
 */
add_action( 'after_setup_theme', function () {
	add_theme_support( 'title-tag' );
	add_theme_support( 'post-thumbnails' );
} );

add_action( 'wp_enqueue_scripts', function () {
	$built = get_theme_file_path( 'santycss.css' );
	if ( file_exists( $built ) ) {
		wp_enqueue_style( 'santycss', get_theme_file_uri( 'santycss.css' ), array(), (string) filemtime( $built ) );
	} else {
		wp_enqueue_style( 'santycss', 'https://cdn.jsdelivr.net/npm/santycss@2.13.1/dist/santy-next.min.css', array(), null );
	}
} );
